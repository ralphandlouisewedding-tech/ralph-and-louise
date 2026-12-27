// Privacy, terms and credits, in a window opened from the footer.
import { el } from './util.js';

const parts = cfg => {
  const { first, second } = cfg.couple;
  return {
    Privacy: [
      ['What we keep', 'Your name and reply, the people coming with you, allergies, diet and pet details, your other answers, your guestbook notes, and when you opened and answered your invitation.'],
      ['How we use it', 'Only to plan the wedding.'],
      ['Who sees it', `${first} and ${second}, those helping them plan, and those who look after this website. Guestbook notes can be read by everyone.`],
      ['Your link', 'It opens your invitation without a password. Please keep it to yourself.'],
      ['Other services', 'Cloudflare hosts the site. The map comes from Google, which sees your internet address when it loads. After a wrong code we keep a scrambled form of yours for a while, to stop guessing.'],
      ['Change or remove it', `Edit your reply until replies close. For anything else, message ${first} or ${second}.`],
    ],
    Terms: [
      ['A private celebration', 'Please reply only for the people on your invitation, and keep your notes kind. We may hide or remove notes.'],
      ['Copyright', `The photos, film, words and design belong to ${first} and ${second} or to the people who made them. Please ask before copying or posting them.`],
      ['Is something here yours?', 'If your work appears without your permission, tell us and we will take it down.'],
    ],
    Credits: [
      cfg.musicCredit && ['Music', cfg.musicCredit],
      cfg.credit && ['Website', cfg.credit],
      ['Lettering', 'Imperial Script, Belleza and Gilda Display, under the SIL Open Font License.'],
      ['Guest list files', 'jsPDF and jsPDF-AutoTable, under the MIT License.'],
      ['QR codes', 'qrcode-generator by Kazuhiko Arase, under the MIT License. QR Code is a registered trademark of DENSO WAVE INCORPORATED.'],
    ].filter(Boolean),
  };
};

export default function policy(cfg) {
  const from = document.activeElement, all = parts(cfg), tabs = el('nav', { 'aria-label': 'Privacy and terms' }), read = el('div', { class: 'read', tabindex: '0', role: 'region' });
  const show = name => {
    tabs.replaceChildren(...Object.keys(all).map(k => el('button', { type: 'button', 'aria-pressed': String(k === name), onclick: () => { show(k); tabs.querySelector('[aria-pressed=true]').focus(); } }, k)));
    read.setAttribute('aria-label', name); read.scrollTop = 0;
    read.replaceChildren(el('dl', {}, all[name].map(([t, text]) => el('div', {}, el('dt', {}, t), el('dd', {}, text)))));
  };
  const d = el('dialog', { class: 'policy', 'aria-label': 'Privacy and terms', onclose: () => { setTimeout(() => d.remove(), 320); document.documentElement.classList.remove('still'); from?.focus({ preventScroll: true }); }, onclick: e => { if (e.target === d) d.close(); } },
    el('div', {}, el('header', {}, tabs, el('button', { type: 'button', class: 'close', 'aria-label': 'Close', onclick: () => d.close() }, '×')), read));
  show('Privacy');
  document.body.append(d);
  document.documentElement.classList.add('still');
  d.showModal();
}
