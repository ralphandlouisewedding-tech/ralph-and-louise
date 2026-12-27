import { el } from './util.js';
export default function questions(root, cfg) {
  root.append(el('div', { class: 'grid' }, el('h2', { class: 'words' }, 'Good to know'),
    el('div', { class: 'list words' }, cfg.questions.map(({ q, a }) => el('details', { name: 'questions' }, el('summary', {}, q), el('p', { class: 'soft' }, a))))));
}
