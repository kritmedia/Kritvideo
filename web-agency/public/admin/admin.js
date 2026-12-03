// Admin dashboard. All lead data is inserted with textContent, never as HTML.
const $ = (id) => document.getElementById(id);
const STATUS_LABEL = { new: 'New', contacted: 'Contacted', qualified: 'Qualified', won: 'Won', lost: 'Lost' };
const state = { page: 1, pages: 1, q: '', status: '', statuses: Object.keys(STATUS_LABEL), current: null };

async function api(path, opts = {}) {
  const res = await fetch(`/api/admin${path}`, {
    credentials: 'same-origin',
    ...opts,
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/login') { showLogin(); throw new Error('Signed out.'); }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status}).`);
  return data;
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children) if (c !== null && c !== undefined) node.append(c instanceof Node ? c : String(c));
  return node;
}
const badge = (s) => el('span', { class: `badge s-${s}` }, el('span', { class: 'dot' }), STATUS_LABEL[s] || s);
const fmtDate = (iso) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function ago(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
let toastT;
function toast(msg, bad = false) {
  const t = $('toast'); t.textContent = msg; t.className = `toast on${bad ? ' bad' : ''}`;
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = 'toast'; }, 2600);
}

/* ---------- views ---------- */
function showLogin() {
  $('app-view').hidden = true; $('login-view').hidden = false;
  closeDrawer();
  $('login-email').focus();
}
async function showApp(me) {
  $('login-view').hidden = true; $('app-view').hidden = false;
  $('who').textContent = me.email;
  await Promise.all([loadStats(), loadLeads()]);
}

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button'); btn.disabled = true; $('login-error').textContent = '';
  try {
    const me = await api('/login', { method: 'POST', body: { email: $('login-email').value, password: $('login-password').value } });
    $('login-password').value = '';
    await showApp(me);
  } catch (err) {
    $('login-error').textContent = err.message;
  } finally { btn.disabled = false; }
});
$('logout').addEventListener('click', async () => { await api('/logout', { method: 'POST', body: {} }).catch(() => {}); showLogin(); });

/* ---------- stats ---------- */
async function loadStats() {
  const s = await api('/stats');
  state.statuses = s.statuses;
  const sel = $('status-filter');
  if (sel.options.length === 1) s.statuses.forEach((k) => sel.append(el('option', { value: k }, STATUS_LABEL[k] || k)));
  const card = (label, value, status, extraClass = '') => {
    const b = el('button', { type: 'button', class: `stat ${extraClass} ${status && state.status === status ? 'on' : ''}` },
      el('span', { class: 'k' }, status ? el('span', { class: `dot s-${status}` }) : null, label), el('span', { class: 'v' }, value));
    b.addEventListener('click', () => { setStatus(state.status === status ? '' : status); });
    return b;
  };
  const total = card('All leads', s.total, '');
  const week = el('div', { class: 'stat static' }, el('span', { class: 'k' }, 'Last 7 days'), el('span', { class: 'v' }, s.last7));
  $('stats').replaceChildren(total, week, ...s.statuses.map((k) => card(STATUS_LABEL[k] || k, s.byStatus[k] ?? 0, k)));
}
function setStatus(status) {
  state.status = status; state.page = 1; $('status-filter').value = status;
  loadStats(); loadLeads();
}

/* ---------- list ---------- */
async function loadLeads() {
  const params = new URLSearchParams({ page: state.page, limit: 25 });
  if (state.q) params.set('q', state.q);
  if (state.status) params.set('status', state.status);
  const exportParams = new URLSearchParams(params); exportParams.delete('page'); exportParams.delete('limit');
  $('export').href = `/api/admin/leads.csv${exportParams.size ? `?${exportParams}` : ''}`;

  const data = await api(`/leads?${params}`);
  state.pages = data.pages;
  const rows = data.leads.map((lead) => {
    const tr = el('tr', { tabindex: '0', class: lead.status === 'new' ? 'unread' : '' },
      el('td', { class: 'when', title: fmtDate(lead.created_at) }, ago(lead.created_at)),
      el('td', {}, el('strong', {}, lead.name), el('small', {}, lead.email)),
      el('td', {}, lead.company || '—'),
      el('td', {}, lead.project_type || '—'),
      el('td', {}, lead.budget || '—'),
      el('td', {}, badge(lead.status)));
    tr.addEventListener('click', () => openDrawer(lead.id));
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(lead.id); } });
    return tr;
  });
  $('rows').replaceChildren(...rows);
  const empty = $('empty');
  empty.hidden = rows.length > 0;
  empty.textContent = state.q || state.status ? 'No leads match these filters.' : 'No leads yet. Enquiries from the website contact form will appear here.';
  const from = data.total ? (data.page - 1) * 25 + 1 : 0;
  $('page-info').textContent = `${from}–${from + data.leads.length - (data.total ? 1 : 0)} of ${data.total}`;
  $('prev').disabled = data.page <= 1;
  $('next').disabled = data.page >= data.pages;
}
let searchT;
$('search').addEventListener('input', (e) => { clearTimeout(searchT); searchT = setTimeout(() => { state.q = e.target.value.trim(); state.page = 1; loadLeads(); }, 250); });
$('status-filter').addEventListener('change', (e) => setStatus(e.target.value));
$('prev').addEventListener('click', () => { state.page--; loadLeads(); });
$('next').addEventListener('click', () => { state.page++; loadLeads(); });
$('refresh').addEventListener('click', async () => { await Promise.all([loadStats(), loadLeads()]); toast('Up to date'); });

/* ---------- drawer ---------- */
let lastFocus = null;
async function openDrawer(id) {
  const lead = await api(`/leads/${id}`);
  state.current = lead;
  lastFocus = document.activeElement;
  $('d-date').textContent = `Received ${fmtDate(lead.created_at)}`;
  $('d-name').textContent = lead.name;
  $('d-email').textContent = lead.email;
  $('d-email').href = `mailto:${encodeURIComponent(lead.email).replace('%40', '@')}`;
  $('d-company').textContent = lead.company || '—';
  $('d-project').textContent = lead.project_type || '—';
  $('d-budget').textContent = lead.budget || '—';
  $('d-message').textContent = lead.message;
  const sel = $('d-status');
  sel.replaceChildren(...state.statuses.map((k) => el('option', { value: k }, STATUS_LABEL[k] || k)));
  sel.value = lead.status;
  $('d-notes').value = lead.notes;
  $('d-saved').textContent = '';
  const subject = encodeURIComponent(`Re: your ${lead.project_type ? lead.project_type.toLowerCase() : 'project'} enquiry`);
  $('d-reply').href = `mailto:${encodeURIComponent(lead.email).replace('%40', '@')}?subject=${subject}`;
  $('d-id').textContent = `#${lead.id}`;
  $('d-ref').textContent = lead.referrer || 'Direct / unknown';
  $('d-ip').textContent = lead.ip || '—';
  $('d-ua').textContent = lead.user_agent || '—';
  $('d-updated').textContent = fmtDate(lead.updated_at);
  $('scrim').hidden = false;
  $('drawer').classList.add('open');
  $('drawer').setAttribute('aria-hidden', 'false');
  $('d-close').focus();
}
function closeDrawer() {
  $('drawer').classList.remove('open');
  $('drawer').setAttribute('aria-hidden', 'true');
  $('scrim').hidden = true;
  state.current = null;
  lastFocus?.focus?.();
}
$('d-close').addEventListener('click', closeDrawer);
$('scrim').addEventListener('click', closeDrawer);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.current) closeDrawer(); });

$('d-save').addEventListener('click', async () => {
  if (!state.current) return;
  const btn = $('d-save'); btn.disabled = true;
  try {
    const updated = await api(`/leads/${state.current.id}`, { method: 'PATCH', body: { status: $('d-status').value, notes: $('d-notes').value } });
    state.current = updated;
    $('d-saved').textContent = 'Saved';
    $('d-updated').textContent = fmtDate(updated.updated_at);
    await Promise.all([loadStats(), loadLeads()]);
  } catch (err) { toast(err.message, true); } finally { btn.disabled = false; }
});
$('d-delete').addEventListener('click', async () => {
  if (!state.current) return;
  const btn = $('d-delete');
  if (btn.dataset.confirm !== String(state.current.id)) {
    btn.dataset.confirm = String(state.current.id);
    btn.textContent = 'Click again to delete permanently';
    setTimeout(() => { btn.dataset.confirm = ''; btn.textContent = 'Delete lead'; }, 4000);
    return;
  }
  try {
    await api(`/leads/${state.current.id}`, { method: 'DELETE' });
    btn.dataset.confirm = ''; btn.textContent = 'Delete lead';
    closeDrawer(); toast('Lead deleted');
    await Promise.all([loadStats(), loadLeads()]);
  } catch (err) { toast(err.message, true); }
});

/* ---------- boot ---------- */
api('/me').then(showApp).catch(() => showLogin());
// Pick up new enquiries while the dashboard is open.
setInterval(() => { if (!$('app-view').hidden && document.visibilityState === 'visible' && !state.current) { loadStats().catch(() => {}); loadLeads().catch(() => {}); } }, 60000);
