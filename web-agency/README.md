# Kritsite Studio — website + leads admin

A dark, scroll-animated agency website with a contact form, and a password-protected admin dashboard
where you can see and manage the leads it collects.

```
web-agency/
├── server.js            # starts everything (site, API, admin)
├── server/
│   ├── app.js           # routes: lead form API + admin API
│   ├── db.js            # SQLite storage (Node's built-in driver)
│   └── security.js      # admin login cookie, rate limiting, cross-site guard
├── public/              # everything the browser downloads
│   ├── index.html, styles.css, main.js, images/, vendor/three.module.min.js
│   └── admin/           # dashboard: index.html, admin.css, admin.js
└── test/api.test.js
```

## Run it

Needs Node.js 22.5 or newer.

```bash
cd web-agency
npm install
cp .env.example .env     # then set ADMIN_EMAIL, ADMIN_PASSWORD and SESSION_SECRET
npm start
```

- Website: http://localhost:3000 — the form is in the **Contact** section.
- Admin: http://localhost:3000/admin — sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

Generate a session secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run the tests with `npm test`.

## What the admin can do

- Totals for all leads, the last 7 days, and each pipeline stage (New → Contacted → Qualified → Won / Lost).
  Click a total to filter by it.
- Search by name, email, company or message; filter by status; page through older leads.
- Open a lead to read the full message, change its status, keep private notes, reply by email, or delete it.
- Export the current view to CSV (opens in Excel / Google Sheets).
- New leads show up automatically every minute while the dashboard is open.

## Security notes

- One admin account, set by environment variables. The login cookie is HTTP-only, `SameSite=Strict`,
  lasts 12 hours, and is HTTPS-only when `NODE_ENV=production`.
- Sign-in is limited to 10 attempts per 15 minutes per IP; the form to 5 submissions per 10 minutes per IP.
- The form has a hidden honeypot field that silently drops most spam bots.
- Admin pages send `noindex`, a strict Content-Security-Policy and block framing.
- CSV export neutralises spreadsheet formulas so a malicious lead can't run anything in Excel.

## Deploying

The server keeps leads in a SQLite file (`DB_FILE`, default `./data/leads.db`), so it needs a host with a
**persistent disk**: e.g. Render (with a disk), Railway (with a volume), Fly.io (with a volume), or any VPS.
Set the variables from `.env.example` in the host's dashboard, set `NODE_ENV=production`, and if the host
puts a proxy in front of the app set `TRUST_PROXY=1`. Back up the database file regularly.

It will **not** keep data on Vercel or Netlify serverless functions, whose disks are wiped. To host there,
swap `server/db.js` for a hosted database (Postgres on Neon/Supabase, etc.) — the rest of the code only
uses the functions that file exports.

## Customise

- Brand name/copy: `public/index.html`
- Form options: the `<select>`s in `public/index.html` **and** `PROJECT_TYPES` / `BUDGETS` in `server/app.js` (they must match)
- Pipeline stages: `STATUSES` in `server/db.js` and `STATUS_LABEL` in `public/admin/admin.js`
- Projects in the work section: `PROJECTS` in `public/main.js`
- Tunnel images: `HERO_IMAGES` in `public/main.js`

The testimonials and “Selected work” projects are sample content — replace them before going live.
