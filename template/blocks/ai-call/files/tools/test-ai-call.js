// Checks the ai-call building block with a pretend Google: the key never leaves the server, failures map to plain
// codes, a busy answer is tried once more, a retired model falls back to the default, the daily turns are honoured,
// and nothing here ever calls a real AI (a test must never spend money or need a key).
const fs = require('fs');
const path = require('path');
const root = p => path.join(__dirname, '..', p);
const errors = [];
const need = (cond, msg) => { if (!cond) errors.push(msg); };
['api/_ai.js', 'api/_auth.js', 'supabase/ai-allowance.sql'].forEach(p => { if (!fs.existsSync(root(p))) { console.error('missing ' + p + ' (the ai-call block)'); process.exit(1); } });

(async () => {
  const ai = require('../api/_ai.js');
  const auth = require('../api/_auth.js');
  const SCHEMA = { type: 'OBJECT', properties: { answer: { type: 'STRING' } }, required: ['answer'] };
  const shape = o => ({ answer: ai.text(o.answer, 20) });
  const good = body => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] }) });
  const bad = (status, text = '') => ({ ok: false, status, text: async () => text });
  let queue = [], calls = [];
  global.fetch = async (url, opts) => { calls.push({ url: String(url), opts }); const next = queue.shift(); if (next instanceof Error) throw next; return next; };
  const logged = []; const realError = console.error; console.error = (...a) => logged.push(a.join(' '));
  const code = async () => { try { await ai.ask([{ text: 'hi' }], SCHEMA, shape); return 'ok'; } catch (e) { return e instanceof ai.AiError ? e.code : 'not an AiError'; } };
  const KEY = 'AIza' + 'SyTESTKEY0123456789abcdefghijklmnopq';   // made up, and split so no scanner takes it for a real key

  delete process.env.GEMINI_API_KEY; delete process.env.GEMINI_MODEL;
  need(await code() === 'not-set-up' && calls.length === 0, 'with no key it says not-set-up and calls nobody');

  process.env.GEMINI_API_KEY = KEY;
  queue = [good({ answer: 'a very long answer that must be trimmed' })];
  const out = await ai.ask([{ text: 'hi' }], SCHEMA, shape);
  need(out.answer === 'a very long answer t', 'the answer comes back through the shape function, trimmed');
  need(calls[0].url.includes(ai.DEFAULT_MODEL) && !calls[0].url.includes('AIza') && calls[0].opts.headers['x-goog-api-key'] === KEY, 'the key travels in a header, never in the address');
  need(!!JSON.parse(calls[0].opts.body).generationConfig.responseSchema, 'the answer is asked for as data, with its schema');

  calls = []; queue = [bad(503), good({ answer: 'x' })];
  need(await code() === 'ok' && calls.length === 2, 'a busy answer (503) is tried once more');
  calls = []; queue = [bad(503), bad(503)];
  need(await code() === 'unavailable' && calls.length === 2, 'still busy after one more try: unavailable, and no third call');
  queue = [bad(429)];
  need(await code() === 'limit', 'too many requests (429) is the limit code');
  queue = [bad(403, '{"error":{"status":"RESOURCE_EXHAUSTED","message":"quota"}}')];
  need(await code() === 'limit', 'a quota refusal is the limit code');
  queue = [bad(403, '{"error":{"status":"PERMISSION_DENIED","message":"API key not valid ' + KEY + '"}}')];
  need(await code() === 'not-set-up', 'a refused key is not-set-up');
  need(logged.length > 0 && !logged.some(l => l.includes(KEY)), 'failure lines in the host log never show the key');
  process.env.GEMINI_MODEL = 'gemini-retired-model';
  calls = []; queue = [bad(404), good({ answer: 'x' })];
  need(await code() === 'ok' && calls[0].url.includes('gemini-retired-model') && calls[1].url.includes(ai.DEFAULT_MODEL), 'a model Google no longer serves falls back to the default model');
  delete process.env.GEMINI_MODEL;
  queue = [bad(404)];
  need(await code() === 'model-gone', 'the default model gone is model-gone');
  queue = [new Error('timeout')];
  need(await code() === 'unavailable', 'no answer at all is unavailable');
  queue = [{ ok: true, status: 200, json: async () => ({ candidates: [{ finishReason: 'SAFETY' }] }) }];
  need(await code() === 'unavailable', 'an unreadable answer is unavailable, not a crash');

  // ---- Sign-in and daily turns (api/_auth.js), with a pretend Supabase ----
  Object.assign(process.env, { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon-test-key' });
  const req = { headers: { authorization: 'Bearer pass-123' } };
  queue = [{ ok: true, json: async () => ({ id: 'user-1' }) }];
  need(await auth.signedIn(req) === true, 'a real pass counts as signed in');
  queue = [{ ok: false, status: 401 }];
  need(await auth.signedIn(req) === false && await auth.signedIn({ headers: {} }) === false, 'a bad pass or no pass is not signed in');
  queue = [{ ok: true, json: async () => false }];
  need(await auth.allow(req, 'ai') === false, 'a clear "no" from the database stops the call');
  queue = [{ ok: true, json: async () => true }];
  need(await auth.allow(req, 'ai') === true, 'a turn left lets the call through');
  queue = [{ ok: false, status: 404, json: async () => ({}) }];
  need(await auth.allow(req, 'ai') === true, 'if the database cannot answer, the app works on');

  const sql = fs.readFileSync(root('supabase/ai-allowance.sql'), 'utf8');
  need(/revoke all on public\.usage_counts from anon, authenticated/.test(sql) && /security definer/.test(sql) && /auth\.uid\(\) is null/.test(sql), 'the turn count is locked: no phone can read or reset it, and signed-out callers get no turns');

  console.error = realError;
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('ai call looks good');
})();
