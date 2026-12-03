// Entry point: serves the site, the lead API and the admin dashboard.
//   npm start            (reads settings from .env — see .env.example)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './server/app.js';

const here = path.dirname(fileURLToPath(import.meta.url));

// Minimal .env loader so the server needs no extra dependency.
const envFile = path.join(here, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const env = process.env;
const production = env.NODE_ENV === 'production';
const problems = [];
if (!env.ADMIN_EMAIL) problems.push('ADMIN_EMAIL is not set.');
if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 12) problems.push('ADMIN_PASSWORD must be at least 12 characters.');
if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) problems.push('SESSION_SECRET must be at least 32 random characters.');
if (problems.length) {
  console.error(`Cannot start:\n  - ${problems.join('\n  - ')}\nCopy .env.example to .env and fill it in.`);
  process.exit(1);
}

const app = createApp({
  dbFile: env.DB_FILE || path.join(here, 'data', 'leads.db'),
  adminEmail: env.ADMIN_EMAIL,
  adminPassword: env.ADMIN_PASSWORD,
  sessionSecret: env.SESSION_SECRET,
  secureCookies: env.SECURE_COOKIES ? env.SECURE_COOKIES === 'true' : production,
  trustProxy: env.TRUST_PROXY ? (Number.isNaN(Number(env.TRUST_PROXY)) ? env.TRUST_PROXY : Number(env.TRUST_PROXY)) : false,
});

const port = Number(env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Site:  http://localhost:${port}`);
  console.log(`Admin: http://localhost:${port}/admin`);
});
