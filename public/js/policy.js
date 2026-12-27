// Privacy, terms and credits, in a window opened from the footer.
import { el } from './util.js';

const parts = cfg => {
  const { first, second } = cfg.couple, social = Object.entries({ Facebook: cfg.social.facebook, WhatsApp: cfg.social.whatsapp }).filter(([, url]) => url);
  const ways = social.flatMap(([name, url], i) => [i ? ' or ' : '', el('a', { href: url, target: '_blank', rel: 'noopener' }, name)]);
  return [
    ['Privacy', [
      ['What we keep', 'Your name, whether you are coming, who is coming with you, any allergies, diet and pet details you give, your answers to our other questions, your guestbook notes, and when your invitation was opened and answered.'],
      ['Why', 'Only to plan the wedding: seats, food and a place for everyone.'],
      ['Who sees it', `${first} and ${second}, the people helping them plan, and those who look after this website. Guestbook notes can be read by everyone who opens the site.`],
      ['Your link', 'Anyone who has your personal link can see and change your reply, so please keep it to yourself.'],
      ['On your device', 'Your browser remembers your invitation so you can come back to it. There are no ads and no visitor tracking of ours.'],
      ['Other services', 'The site and its records are kept with Cloudflare. The map comes from Google, which receives your internet address when it loads. After a wrong code, we keep a scrambled form of your internet address for a while to stop guessing.'],
      ['Changes and removal', ['You can change your reply until replies close. To see, correct or remove what we keep about you, message ', ...(ways.length ? ways : [`${first} or ${second}`]), '.']],
    ]],
    ['Terms', [
      ['Using this site', 'This is a private celebration. Please reply only for the people on your invitation, and keep your notes kind. We may hide or remove notes.'],
      ['Copyright', `The photos, film, words and design belong to ${first} and ${second} or to the people who made them. Please ask before copying or posting them elsewhere.`],
      ['Something of yours here?', 'If your work appears here without your permission, tell us and we will take it down.'],
    ]],
    ['Credits', [
      cfg.musicCredit && ['Music', cfg.musicCredit],
      ['Lettering', 'Imperial Script, Belleza and Gilda Display, under the SIL Open Font License.'],
      ['QR codes', 'qrcode-generator by Kazuhiko Arase, under the MIT License. QR Code is a registered trademark of DENSO WAVE INCORPORATED.'],
      cfg.credit && ['Website', cfg.credit],
    ].filter(Boolean)],
  ];
};

export default function policy(cfg) {
  const from = document.activeElement;
  const d = el('dialog', { class: 'policy', 'aria-label': 'Privacy and terms', onclose: () => { d.remove(); document.documentElement.classList.remove('still'); from?.focus({ preventScroll: true }); }, onclick: e => { if (e.target === d) d.close(); } },
    el('div', {}, el('header', {}, el('b', {}, 'Privacy and terms'), el('button', { type: 'button', 'aria-label': 'Close', onclick: () => d.close() }, '×')),
      el('div', { class: 'read', tabindex: '0', role: 'region', 'aria-label': 'Privacy and terms' }, parts(cfg).map(([title, rows]) => el('section', {}, el('h3', {}, title), el('dl', {}, rows.map(([t, text]) => el('div', {}, el('dt', {}, t), el('dd', {}, text)))))))));
  document.body.append(d);
  document.documentElement.classList.add('still');
  d.showModal();
}
