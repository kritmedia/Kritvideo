// Admin auth (signed session cookie), rate limiting and small request guards.
import crypto from 'node:crypto';

const COOKIE = 'ks_admin';
const SESSION_HOURS = 12;

const b64url = (buf) => Buffer.from(buf).toString('base64url');

export function createAuth({ email, password, secret, secureCookies }) {
  const adminEmail = email.trim().toLowerCase();
  // Hash the configured password once so every comparison takes the same time.
  const salt = crypto.randomBytes(16);
  const expected = crypto.scryptSync(password, salt, 32);

  function checkCredentials(inputEmail, inputPassword) {
    const got = crypto.scryptSync(String(inputPassword ?? ''), salt, 32);
    const passOk = crypto.timingSafeEqual(got, expected);
    const a = Buffer.from(String(inputEmail ?? '').trim().toLowerCase()), b = Buffer.from(adminEmail);
    const emailOk = a.length === b.length && crypto.timingSafeEqual(a, b);
    return passOk && emailOk;
  }

  function sign(payload) {
    const body = b64url(JSON.stringify(payload));
    const mac = b64url(crypto.createHmac('sha256', secret).update(body).digest());
    return `${body}.${mac}`;
  }
  function verify(token) {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const [body, mac] = token.split('.');
    const want = b64url(crypto.createHmac('sha256', secret).update(body).digest());
    if (mac.length !== want.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
    try {
      const p = JSON.parse(Buffer.from(body, 'base64url').toString());
      return p.exp > Date.now() ? p : null;
    } catch { return null; }
  }

  const cookieOpts = { httpOnly: true, sameSite: 'strict', secure: secureCookies, path: '/' };

  return {
    checkCredentials,
    login(res) {
      const exp = Date.now() + SESSION_HOURS * 3600e3;
      res.cookie(COOKIE, sign({ sub: adminEmail, exp }), { ...cookieOpts, maxAge: SESSION_HOURS * 3600e3 });
      return { email: adminEmail, expiresAt: new Date(exp).toISOString() };
    },
    logout(res) { res.clearCookie(COOKIE, cookieOpts); },
    session(req) { return verify(parseCookies(req.headers.cookie)[COOKIE]); },
    requireAdmin: (req, res, next) => {
      const s = verify(parseCookies(req.headers.cookie)[COOKIE]);
      if (!s) return res.status(401).json({ error: 'Not signed in.' });
      req.admin = s;
      next();
    },
  };
}

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

// Fixed-window, in-memory rate limiter keyed by client IP.
export function rateLimit({ windowMs, max, message }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const key = req.ip, now = Date.now();
    let h = hits.get(key);
    if (!h || h.reset < now) { h = { count: 0, reset: now + windowMs }; hits.set(key, h); }
    h.count++;
    if (h.count > max) {
      res.set('Retry-After', String(Math.ceil((h.reset - now) / 1000)));
      return res.status(429).json({ error: message });
    }
    next();
  };
}

// Blocks cross-site form posts against the admin API: state-changing requests must be JSON
// and, when the browser sends an Origin, it must match this host.
export function sameOriginJson(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin) {
    let host;
    try { host = new URL(origin).host; } catch { host = ''; }
    if (host !== req.get('host')) return res.status(403).json({ error: 'Cross-origin request blocked.' });
  }
  if (req.method !== 'DELETE' && !req.is('application/json')) return res.status(415).json({ error: 'Expected JSON.' });
  next();
}
