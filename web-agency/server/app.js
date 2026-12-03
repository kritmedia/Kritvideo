import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, STATUSES } from './db.js';
import { createAuth, rateLimit, sameOriginJson } from './security.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

export const PROJECT_TYPES = ['Website design & build', 'Website redesign', 'E-commerce store', 'Brand identity', 'SEO & growth', 'Something else'];
export const BUDGETS = ['Under ₹50k', '₹50k – ₹1.5L', '₹1.5L – ₹5L', '₹5L+', 'Not sure yet'];

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);

export function createApp(config) {
  const db = openDb(config.dbFile);
  const auth = createAuth({ email: config.adminEmail, password: config.adminPassword, secret: config.sessionSecret, secureCookies: config.secureCookies });
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);

  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    next();
  });
  app.use('/api', express.json({ limit: '32kb' }));

  /* ---------------- public: lead capture ---------------- */
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.get('/api/lead-options', (req, res) => res.json({ projectTypes: PROJECT_TYPES, budgets: BUDGETS }));

  app.post('/api/leads', rateLimit({ windowMs: 10 * 60e3, max: 5, message: 'Too many submissions. Please try again in a few minutes.' }), (req, res) => {
    const b = req.body || {};
    // Honeypot: real visitors never see this field. Answer as if it worked so bots learn nothing.
    if (clean(b.website, 200)) return res.status(201).json({ ok: true });

    const lead = {
      name: clean(b.name, 120),
      email: clean(b.email, 254).toLowerCase(),
      company: clean(b.company, 160),
      project_type: clean(b.projectType, 80),
      budget: clean(b.budget, 40),
      message: clean(b.message, 5000),
      ip: clean(req.ip, 64),
      user_agent: clean(req.get('user-agent'), 300),
      referrer: clean(b.referrer || req.get('referer'), 500),
    };
    const errors = {};
    if (!lead.name) errors.name = 'Please tell us your name.';
    if (!EMAIL_RE.test(lead.email)) errors.email = 'Please enter a valid email address.';
    if (lead.project_type && !PROJECT_TYPES.includes(lead.project_type)) errors.projectType = 'Pick one of the listed options.';
    if (lead.budget && !BUDGETS.includes(lead.budget)) errors.budget = 'Pick one of the listed options.';
    if (lead.message.length < 10) errors.message = 'A sentence or two about the project helps us reply properly.';
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please check the highlighted fields.', fields: errors });

    const saved = db.insert(lead);
    console.log(`[lead] #${saved.id} ${saved.email}`);
    res.status(201).json({ ok: true, id: saved.id });
  });

  /* ---------------- admin: auth ---------------- */
  const adminApi = express.Router();
  adminApi.use(sameOriginJson);
  adminApi.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  adminApi.post('/login', rateLimit({ windowMs: 15 * 60e3, max: 10, message: 'Too many sign-in attempts. Try again in 15 minutes.' }), (req, res) => {
    const { email, password } = req.body || {};
    if (!auth.checkCredentials(email, password)) return res.status(401).json({ error: 'Wrong email or password.' });
    res.json({ ok: true, ...auth.login(res) });
  });
  adminApi.post('/logout', (req, res) => { auth.logout(res); res.json({ ok: true }); });
  adminApi.get('/me', (req, res) => {
    const s = auth.session(req);
    if (!s) return res.status(401).json({ error: 'Not signed in.' });
    res.json({ email: s.sub, expiresAt: new Date(s.exp).toISOString() });
  });

  /* ---------------- admin: leads ---------------- */
  adminApi.use(auth.requireAdmin);
  const idParam = (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ error: 'Bad id.' }); return null; }
    return id;
  };

  adminApi.get('/stats', (req, res) => res.json({ ...db.stats(), statuses: STATUSES }));
  adminApi.get('/leads', (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const page = Math.max(1, Number(req.query.page) || 1);
    const q = clean(req.query.q, 100), status = clean(req.query.status, 20);
    const { rows, total } = db.list({ q, status, limit, offset: (page - 1) * limit });
    res.json({ leads: rows, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  });
  adminApi.get('/leads.csv', (req, res) => {
    const rows = db.all({ q: clean(req.query.q, 100), status: clean(req.query.status, 20) });
    const cols = ['id', 'created_at', 'status', 'name', 'email', 'company', 'project_type', 'budget', 'message', 'notes', 'referrer'];
    const cell = (v) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
      return `"${s.replace(/"/g, '""')}"`;
    };
    const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n');
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"` });
    res.send('﻿' + csv);
  });
  adminApi.get('/leads/:id', (req, res) => {
    const id = idParam(req, res); if (!id) return;
    const lead = db.get(id);
    lead ? res.json(lead) : res.status(404).json({ error: 'Lead not found.' });
  });
  adminApi.patch('/leads/:id', (req, res) => {
    const id = idParam(req, res); if (!id) return;
    if (!db.get(id)) return res.status(404).json({ error: 'Lead not found.' });
    const { status, notes } = req.body || {};
    if (status !== undefined && !STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status.' });
    res.json(db.update(id, { status, notes: notes === undefined ? undefined : clean(notes, 5000) }));
  });
  adminApi.delete('/leads/:id', (req, res) => {
    const id = idParam(req, res); if (!id) return;
    db.remove(id) ? res.json({ ok: true }) : res.status(404).json({ error: 'Lead not found.' });
  });

  app.use('/api/admin', adminApi);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  /* ---------------- pages ---------------- */
  app.use('/admin', (req, res, next) => {
    res.set({
      'X-Frame-Options': 'DENY',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    });
    next();
  });
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'], maxAge: '1h' }));
  app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html')));

  app.locals.db = db;
  return app;
}
