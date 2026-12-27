# Ralph & Louise

Wedding website with RSVP, a guestbook and a private dashboard for the couple. Every push to `main` updates the site.

Live site: https://ralph-and-louise.pages.dev

## Cloudflare Pages settings
| Setting | Value |
|---|---|
| Framework preset | None |
| Build command | leave blank |
| Build output directory | `public` |
| D1 database binding | `DB` |
| Secret | `COUPLE_PASSCODE`, 4 characters or more |

Make a new deployment after changing the binding or the secret. The tables are made the first time the site runs. Never write the passcode in a file here.

## Where things are
- `public/site.config.js`: names, date, program, venue, dress code, questions and social links
- `functions/api/`: RSVP, guestbook and dashboard
- `public/js/export.js`: the guest list as PDF, Excel or CSV
- `public/media/turning-page.mp3`: the couple's song, set in the config. It has its own fades and is kept quiet
- `public/js/policy.js`: privacy, terms and credits, opened from the footer
- Dashboard: open `/#couple` on the site. The couple can change the details, story, photos, places, times, dress code, logo, RSVP questions, last day to reply and good-to-know questions there; what they save wins over the config

Fonts: Imperial Script, Belleza and Gilda Display (SIL Open Font License). QR codes: qrcode-generator (MIT). PDF files: jsPDF and jsPDF-AutoTable (MIT).
