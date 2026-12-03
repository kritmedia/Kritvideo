import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';

let server, base;
const ADMIN = { email: 'admin@example.com', password: 'correct horse battery' };

before(async () => {
  const app = createApp({ dbFile: ':memory:', adminEmail: ADMIN.email, adminPassword: ADMIN.password, sessionSecret: 'x'.repeat(40), secureCookies: false });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const post = (path, body, headers = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const goodLead = { name: 'Asha Rao', email: 'Asha@Example.com', company: 'Rao Bakes', projectType: 'E-commerce store', budget: '₹50k – ₹1.5L', message: 'We need an online store for our bakery.' };

async function login() {
  const res = await post('/api/admin/login', ADMIN);
  assert.equal(res.status, 200);
  return res.headers.get('set-cookie').split(';')[0];
}

test('stores a valid lead', async () => {
  const res = await post('/api/leads', goodLead);
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.ok(body.id > 0);
});

test('rejects invalid leads with field errors', async () => {
  const res = await post('/api/leads', { name: '', email: 'nope', message: 'hi', budget: 'a million' });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.deepEqual(Object.keys(body.fields).sort(), ['budget', 'email', 'message', 'name']);
});

test('honeypot submissions look successful but are not stored', async () => {
  const cookie = await login();
  const before = (await (await fetch(`${base}/api/admin/stats`, { headers: { cookie } })).json()).total;
  const res = await post('/api/leads', { ...goodLead, website: 'http://spam.example' });
  assert.equal(res.status, 201);
  const afterTotal = (await (await fetch(`${base}/api/admin/stats`, { headers: { cookie } })).json()).total;
  assert.equal(afterTotal, before);
});

test('admin API requires a session', async () => {
  assert.equal((await fetch(`${base}/api/admin/leads`)).status, 401);
  assert.equal((await fetch(`${base}/api/admin/leads`, { headers: { cookie: 'ks_admin=forged.token' } })).status, 401);
});

test('wrong password is refused', async () => {
  const res = await post('/api/admin/login', { email: ADMIN.email, password: 'wrong' });
  assert.equal(res.status, 401);
});

test('admin can list, search, update and delete leads', async () => {
  const cookie = await login();
  const me = await (await fetch(`${base}/api/admin/me`, { headers: { cookie } })).json();
  assert.equal(me.email, ADMIN.email);

  const list = await (await fetch(`${base}/api/admin/leads?q=bakery`, { headers: { cookie } })).json();
  assert.equal(list.total, 1);
  const lead = list.leads[0];
  assert.equal(lead.email, 'asha@example.com');
  assert.equal(lead.status, 'new');

  const patched = await fetch(`${base}/api/admin/leads/${lead.id}`, { method: 'PATCH', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'contacted', notes: 'Called on Monday' }) });
  assert.equal(patched.status, 200);
  assert.equal((await patched.json()).status, 'contacted');

  const bad = await fetch(`${base}/api/admin/leads/${lead.id}`, { method: 'PATCH', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'bogus' }) });
  assert.equal(bad.status, 400);

  const filtered = await (await fetch(`${base}/api/admin/leads?status=contacted`, { headers: { cookie } })).json();
  assert.equal(filtered.total, 1);

  const stats = await (await fetch(`${base}/api/admin/stats`, { headers: { cookie } })).json();
  assert.equal(stats.byStatus.contacted, 1);

  const del = await fetch(`${base}/api/admin/leads/${lead.id}`, { method: 'DELETE', headers: { cookie } });
  assert.equal(del.status, 200);
  assert.equal((await fetch(`${base}/api/admin/leads/${lead.id}`, { headers: { cookie } })).status, 404);
});

test('CSV export escapes formulas and quotes', async () => {
  await post('/api/leads', { ...goodLead, name: '=HYPERLINK("x")', message: 'Has "quotes", and commas.' });
  const cookie = await login();
  const res = await fetch(`${base}/api/admin/leads.csv`, { headers: { cookie } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/csv/);
  const csv = await res.text();
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(csv.includes('"Has ""quotes"", and commas."'));
});

test('cross-origin admin writes are blocked', async () => {
  const cookie = await login();
  const res = await fetch(`${base}/api/admin/leads/1`, { method: 'DELETE', headers: { cookie, origin: 'https://evil.example' } });
  assert.equal(res.status, 403);
});

test('lead submissions are rate limited', async () => {
  let last;
  for (let i = 0; i < 6; i++) last = await post('/api/leads', goodLead);
  assert.equal(last.status, 429);
});

test('server code and data are not served as static files', async () => {
  for (const p of ['/server.js', '/server/app.js', '/package.json', '/.env']) {
    const res = await fetch(base + p);
    const text = await res.text();
    assert.ok(!text.includes('createApp') && !text.includes('ADMIN_PASSWORD'), `${p} leaked`);
  }
});
