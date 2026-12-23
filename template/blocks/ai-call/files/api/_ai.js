// The ONE place the app talks to an AI (building block "ai-call", lifted from Plant-Life's api/_ai.js). Today it is
// Gemini (free tier, reads photos, answers as data). To swap to another AI later, only this file changes.
// The key stays on the server: never call an AI from browser or phone code, where anyone can read the key.
// Files starting with "_" in api/ are shared helpers, not web addresses.
// GEMINI_MODEL in the host's settings overrides the default; if Google stops serving that model, it falls back.
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const MODEL = () => (process.env.GEMINI_MODEL || '').trim() || DEFAULT_MODEL;

// code is one of: 'not-set-up' (no key, or the key was refused), 'limit' (free limit or quota reached),
// 'model-gone' (Google no longer serves the model), 'unavailable' (busy, no answer, unreadable answer).
// Show the user a plain message per code and a way to carry on without the AI.
class AiError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

// One line in the Vercel logs when an AI call fails, so the real cause can be read there (Vercel > Logs).
// It holds the model name, Google's answer code and Google's short error text, never the key, the photo or
// the question. Anything shaped like a Google key is blanked out, just in case.
function logFailure(what, detail) {
  const clean = String(detail || '').replace(/AIza[0-9A-Za-z_-]{10,}/g, '[key hidden]').replace(/\s+/g, ' ').slice(0, 300);
  console.error('[ai] model=' + MODEL() + ' ' + what + (clean ? ' | ' + clean : ''));
}
// Google's error answer is JSON like {"error":{"code":404,"status":"NOT_FOUND","message":"..."}}; keep only those three.
function googleError(t) {
  try { const e = JSON.parse(t).error || {}; return [e.status, e.message].filter(Boolean).join(': '); }
  catch (x) { return ''; }
}

const wait = ms => new Promise(r => setTimeout(r, ms));

// One call to Google. Gemini 3 models drop "temperature" (Google says to leave it out), so only 2.x gets it.
function callGemini(model, key, parts, schema) {
  const config = { responseMimeType: 'application/json', responseSchema: schema };
  if (/^gemini-2\./.test(model)) config.temperature = 1;
  return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: config }),
    signal: AbortSignal.timeout(25000),
  });
}

// parts: what to send (text and photos, in Gemini's shape). schema: the answer's shape, so it comes back as data, not
// prose. shape: a function that trims the answer to safe lengths before it goes to the phone (never skip it).
async function ask(parts, schema, shape) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) { logFailure('no GEMINI_API_KEY set'); throw new AiError('not-set-up', 'The AI helper is not set up yet.'); }
  let model = MODEL();
  let res, t = '';
  // Up to 3 tries: once more if Google is really busy (500, 502, 503, 504), and once more on the default model
  // if a GEMINI_MODEL override names a model Google no longer serves (404).
  for (let attempt = 0, retried = false, fellBack = false; ; attempt++) {
    try { res = await callGemini(model, key, parts, schema); }
    catch (e) { logFailure('no answer (' + (e && e.name) + ')'); throw new AiError('unavailable', 'The AI helper did not answer.'); }
    if (res.ok) break;
    t = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
    logFailure('status=' + res.status + (model !== MODEL() ? ' (model ' + model + ')' : ''), googleError(t));
    if ([500, 502, 503, 504].includes(res.status) && !retried) { retried = true; await wait(1500); continue; }
    if (res.status === 404 && !fellBack && model !== DEFAULT_MODEL) { fellBack = true; model = DEFAULT_MODEL; continue; }
    break;
  }
  if (!res.ok) {
    if (res.status === 429) throw new AiError('limit', 'The free limit is reached.');
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new AiError(/RESOURCE_EXHAUSTED|quota/i.test(t) ? 'limit' : 'not-set-up', 'The AI helper key was refused.');
    }
    if (res.status === 404) throw new AiError('model-gone', 'Google no longer serves this AI model.');
    throw new AiError('unavailable', 'The AI helper is busy.');
  }
  let out, body;
  try {
    body = await res.json();
    out = JSON.parse(body.candidates[0].content.parts.map(p => p.text || '').join(''));
  } catch (e) {
    const c = body && body.candidates && body.candidates[0];
    logFailure('unreadable answer', 'finishReason=' + (c && c.finishReason) + ' blockReason=' + (body && body.promptFeedback && body.promptFeedback.blockReason));
    throw new AiError('unavailable', 'The AI helper gave an answer that could not be read.');
  }
  return shape(out);
}

// Trims one text field of an answer: use it in every `shape` function.
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

module.exports = { ask, text, AiError, DEFAULT_MODEL };
