# Building block: AI call on the server
*Lifted from Plant-Life, where it has run live since December 2026 with Gemini's free tier. Fits an app with server functions in `api/` (Vercel) and Supabase sign-in.*

**What you get:** `api/_ai.js`, the one place the app talks to an AI, and `api/_auth.js`, which checks the caller is signed in and takes one of their daily turns.

**Why it is worth copying, not rewriting:**
- The key stays on the server and travels in a header, never in a web address or in browser code.
- Every failure becomes one of four plain codes (`not-set-up`, `limit`, `model-gone`, `unavailable`), so the app can always say something useful and offer a way on without the AI.
- A busy answer is tried once more. A model Google has retired falls back to the default model.
- Failures leave one line in the host's log with the model and Google's short error, never the key, the photo or the question.
- Each signed-in person gets a daily number of turns, counted in the database where no phone can reset it. A stranger gets none. That is a spending cap that works even on a free tier.

**The pattern for a server function:**
```js
const ai = require('./_ai');
const { signedIn, allow, OUT_OF_TURNS } = require('./_auth');
const SCHEMA = { type: 'OBJECT', properties: { tip: { type: 'STRING' } }, required: ['tip'] };
const shape = o => ({ tip: ai.text(o.tip, 300) });
const MESSAGES = { limit: 'The helper has hit its limit for now. Try again later.', 'not-set-up': 'The helper is not set up yet.',
  unavailable: 'The helper is busy. Try again later.', 'model-gone': 'The helper needs an update.' };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Use POST.' });
  if (!(await signedIn(req))) return res.status(401).json({ ok: false, code: 'signed-out', message: 'Please sign in again.' });
  if (!(await allow(req, 'ai'))) return res.status(429).json({ ok: false, code: 'limit', message: OUT_OF_TURNS });
  try {
    const question = String((req.body || {}).question || '').slice(0, 500);   // always cut what the user sent
    return res.status(200).json({ ok: true, ...(await ai.ask([{ text: 'Give one short tip about: ' + question }], SCHEMA, shape)) });
  } catch (e) {
    const code = e instanceof ai.AiError ? e.code : 'unavailable';
    return res.status(code === 'limit' ? 429 : 503).json({ ok: false, code, message: MESSAGES[code] });
  }
};
```
A test for such a function replaces `fetch` with a stand-in, as `tools/test-ai-call.js` does: a test never calls a real AI.
