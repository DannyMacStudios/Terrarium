// The error log's shared helper (building block "error-log", lifted from Plant-Life): cleans an entry so it holds no personal data, then
// stores it in, or reads it from, the locked error_log table with the server-only database key.
// Files starting with "_" in api/ are shared helpers, not web addresses.

// Removes anything that could identify a person, then cuts to max characters.
function scrub(value, max) {
  return String(value == null ? '' : value).slice(0, 2000)
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')            // email addresses
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]')              // sign-in passes
    .replace(/(https?:\/\/[^\s?#]+)[?#]\S*/g, '$1')                // web addresses lose their ?extras
    .replace(/[A-Za-z0-9_-]{32,}/g, '[token]')                     // long codes: keys, ids, file names
    .replace(/[`<>{}|*#@\\]/g, ' ')                                 // marks that could dress text up as something else
    .replace(/\s+/g, ' ').trim().slice(0, max);
}

// The health check's report is read by Claude sessions that can change the live app, so someone who is not signed in
// may not put their own words in it: only the app's own place names and a few browser errors are kept from them.
// EDIT THIS LIST: the `where` names this app's own code reports (public/errors.js sends 'page error' and 'background task').
const PLACES = new Set(['page error', 'background task', 'start up', 'save button', 'delete button', 'test error', 'settings']);
const KNOWN = /^(Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.|bad answer \d{3}|Not signed in\.|The database is not set up yet\.)$/;
const HIDDEN = '(text hidden: sent by someone not signed in)';

// One entry holds exactly: version, where, message (and the database adds the time).
function clean(raw, opts) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const version = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(String(r.version)) ? String(r.version) : 'unknown';
  const e = { version, where: scrub(r.where, 60) || 'unknown', message: scrub(r.message, 300) || 'no message' };
  if (opts && opts.stranger) {
    if (!PLACES.has(e.where)) e.where = 'unknown';
    if (!KNOWN.test(e.message)) e.message = HIDDEN;
  }
  return e;
}

function conf() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('not-set-up');
  return { url, headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' } };
}

async function add(raw, opts) {
  const { url, headers } = conf();
  const e = clean(raw, opts);
  const res = await fetch(url + '/rest/v1/error_log', { method: 'POST', headers: Object.assign({ Prefer: 'return=minimal' }, headers),
    body: JSON.stringify({ version: e.version, place: e.where, message: e.message }), signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error('store-failed');
}

// Entries from the last `days` days, oldest first, in the shape the health check reads.
async function recent(days) {
  const { url, headers } = conf();
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const res = await fetch(url + '/rest/v1/error_log?select=created_at,version,place,message&order=created_at.asc&limit=500&created_at=gte.' +
    encodeURIComponent(since), { headers, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error('read-failed');
  return (await res.json()).map(r => ({ time: r.created_at, version: r.version, where: r.place, message: r.message }));
}

module.exports = { scrub, clean, add, recent };
