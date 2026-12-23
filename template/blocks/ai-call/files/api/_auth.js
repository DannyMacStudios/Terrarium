// Shared by the server functions (building block "ai-call", lifted from Plant-Life): asks Supabase whether the pass (token) belongs to a real signed-in person.
// Files starting with "_" in api/ are shared helpers, not web addresses.
async function whoIs(req) {
  const url = process.env.SUPABASE_URL, anon = process.env.SUPABASE_ANON_KEY;
  const auth = req.headers && (req.headers.authorization || req.headers.Authorization);
  if (!url || !anon || !auth) return null;
  try {
    const r = await fetch(url + '/auth/v1/user', { headers: { apikey: anon, Authorization: auth }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    let u = {};
    try { u = await r.json(); } catch (e) { /* a yes with no details still means signed in */ }
    return { id: u && u.id ? String(u.id) : '' };
  } catch (e) { return null; }
}
async function signedIn(req) { return !!(await whoIs(req)); }

// Takes one of this person's daily turns (the kinds and their daily caps are in supabase/ai-allowance.sql). Only a clear "no"
// from the database stops them: if it cannot answer (say the database update has not been run yet), the app works on.
async function allow(req, what) {
  const url = process.env.SUPABASE_URL, anon = process.env.SUPABASE_ANON_KEY;
  const auth = req.headers && (req.headers.authorization || req.headers.Authorization);
  if (!url || !anon || !auth) return true;
  try {
    const r = await fetch(url + '/rest/v1/rpc/use_allowance', { method: 'POST', headers: { apikey: anon, Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ what }), signal: AbortSignal.timeout(10000) });
    return !(r.ok && (await r.json()) === false);
  } catch (e) { return true; }
}
const OUT_OF_TURNS = 'That is all your AI helper turns for today. They come back tomorrow.';

module.exports = { signedIn, whoIs, allow, OUT_OF_TURNS };
