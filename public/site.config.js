// Everything that changes from one couple to the next lives in this file.
// Anything still unknown stays null: the site shows "To follow" or hides that part.
// The couple can change most of this in their dashboard, under Site content. What they save there wins over this file.
export default {
  // true  = replies stay in this browser, for showing the design
  // false = replies go to the private database (see README.md)
  preview: false,

  couple: {
    first: 'Ralph',
    second: 'Louise',
    full: 'Ralph Bangalan & Louise Lane Tanjuan',
    monogram: 'R&L',
    hashtag: '#TheLaneToEveRalphter',
  },
  date: '2028-03-27',
  dateText: '27 March 2028',
  countdown: false,
  motif: 'An old-world romantic European garden wedding',

  // Order on the page. Remove a line to drop a section.
  // The guestbook opens for each guest once they have replied.
  sections: ['film', 'about', 'photos', 'date', 'program', 'venue', 'dress', 'questions', 'rsvp', 'guestbook'],

  theme: {
    burgundy: '#4f0c16',
    wine: '#2b0509',
    olive: '#454f2d',
    leaf: '#6f7a4c',
    sage: '#b3bd9f',
    champagne: '#ecdfc6',
    ivory: '#f7f2e6',
    ink: '#2c1a17',
  },

  // The opening film: silent, looped and darkened. 'tall' is a second crop for phones.
  film: {
    wide: ['media/wide.webm', 'media/wide.mp4'], widePoster: 'img/film.webp',
    tall: ['media/tall.webm', 'media/tall.mp4'], tallPoster: 'img/film-tall.webp',
  },

  about: {
    title: 'Our story',
    line: 'From here on, we walk one lane.',
    text: null, // two or three short sentences from the couple
    photo: 'img/photos/dome.webp',
    alt: 'Ralph holds Louise close on a stone balcony',
    at: '66% 90%', zoom: 1.7,
  },

  photos: {
    wide: { photo: 'img/photos/hands.webp', alt: 'Ralph and Louise holding hands among columns and vines' },
    prints: [
      { photo: 'img/photos/stairs.webp', alt: 'Ralph dips Louise on a curved staircase', at: '50% 62%' },
      { photo: 'img/photos/balcony.webp', alt: 'Ralph and Louise in burgundy on a stone balcony', at: '60% 90%', zoom: 1.45 },
      { photo: 'img/photos/chandelier.webp', alt: 'Louise and Ralph with the ring, beneath a chandelier', at: '50% 74%', zoom: 1.3 },
      { photo: 'img/photos/column.webp', alt: 'Ralph and Louise beside a white column', at: '50% 62%', zoom: 1.2 },
      { photo: 'img/photos/door.webp', alt: 'Ralph and Louise on the steps of a stone archway', at: '52% 72%', zoom: 1.2 },
    ],
  },

  // time: '15:00' when known. at: whose address shows the same time
  program: {
    title: 'The day',
    moments: [
      { title: 'Arrive', time: null },
      { title: 'Ceremony', time: null, at: 'ceremony' },
      { title: 'Photographs', time: null },
      { title: 'Reception', time: null, at: 'reception' },
      { title: 'Dancing', time: null },
    ],
  },

  venue: {
    title: 'Where',
    photo: 'img/photos/knee.webp',
    alt: 'Ralph on one knee, holding Louise’s hands',
    ceremony: { name: null, address: null, map: null },
    reception: { name: null, address: null, map: null },
  },

  dress: {
    title: 'What to wear',
    groups: [
      {
        name: 'Guests',
        fabrics: [
          { name: 'Dusty pink', color: '#c9959a', who: 'Ladies' },
          { name: 'Blush', color: '#e3bdb8', who: 'Ladies' },
          { name: 'Light sage', color: '#b4bf9f', who: 'Ladies' },
          { name: 'Soft olive', color: '#8d9465', who: 'Ladies' },
          { name: 'Black', color: '#201d1e', who: 'Gentlemen' },
          { name: 'Charcoal', color: '#53535a', who: 'Gentlemen' },
        ],
        lines: [
          ['Ladies', 'Formal dresses in light dusty pink, blush pink, light sage, or soft olive green. Soft floral prints are welcome.'],
          ['Gentlemen', 'Formal black or charcoal gray suits.'],
        ],
      },
      {
        name: 'Principal sponsors and entourage',
        fabrics: [
          { name: 'Burgundy satin', color: '#651226', who: 'Ladies' },
          { name: 'Black suit', color: '#201d1e', who: 'Gentlemen' },
          { name: 'Sage tie', color: '#9caa86', who: 'Gentlemen' },
          { name: 'Olive tie', color: '#6a7040', who: 'Gentlemen' },
          { name: 'Forest tie', color: '#2f4a35', who: 'Gentlemen' },
        ],
        lines: [
          ['Ladies', 'Burgundy satin formal gowns, in any silhouette.'],
          ['Gentlemen', 'Black formal suits with neckties in sage, olive, or forest green.'],
        ],
      },
    ],
    avoid: 'Kindly avoid stark white, beige, neon colors, and shades outside the palette.',
  },

  questions: [
    { q: 'A plus-one?', a: 'Yes. Add everyone coming with you when you reply.' },
    { q: 'Little ones?', a: 'Yes, bring them.' },
    { q: 'Furry ones?', a: 'Paws are welcome! We’ve prepared little treats for your furry companions. Kindly ensure they wear pet diapers throughout the event.' },
    { q: 'A change of plans?', a: 'Edit your RSVP until the deadline.' },
    { q: 'Gifts?', a: 'Gift guide to follow.' },
  ],

  // The card inside the envelope. A guest's own link adds their name above it.
  invitation: { line: 'You are invited to the wedding of' },

  // deadline: '2028-02-27' closes replies at the end of that day, Philippine time
  // guestsPerInvite: the most people one invitation can bring
  // diet and pets: whether to ask about them. asks: the couple's own questions, made in the dashboard
  rsvp: {
    deadline: null, utcOffset: '+08:00', notesPerInvite: 3, guestsPerInvite: 20,
    title: 'Will you come?', diet: true, dietText: 'Allergies or dietary needs', pets: true, petText: 'Will you be bringing a furry companion?', asks: [],
  },

  // The maker's own links, as logos in the footer. The couple cannot change these. null shows the logo without a link; put the full address between quotes to link it.
  // WhatsApp addresses look like https://wa.me/ followed by the number with its country code.
  social: { facebook: null, whatsapp: null },
  credit: 'Made by Dawn - Danica Zacate',

  // A quiet excerpt with its own fade in and out, such as 'media/song.mp3'. null hides the play button.
  // The song needs its owners' permission. The couple confirmed theirs.
  music: 'media/turning-page.mp3',
  musicCredit: '“Turning Page” by Sleeping At Last.', // title and artist, shown under Privacy and terms
};
