// Server function: the app sends it a short note when something goes wrong (see public/errors.js).
// No sign-in needed (a sign-in problem is an error worth knowing about too); the note is cleaned of anything
// personal, and the table keeps at most 500 entries, so a loop of errors cannot fill it. Without a sign-in the
// sender's own words are dropped (see _errorlog.js), so strangers cannot write into the health report.
const log = require('./_errorlog');
// With a sign-in helper (api/_auth.js, from the "ai-call" block or your own) signed-in people's words are kept.
// Without one, everyone counts as a stranger: the safe default.
let signedIn = async () => false;
try { signedIn = require('./_auth').signedIn || signedIn; } catch (e) { /* no sign-in helper in this app */ }

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Use POST.' });
  try {
    await log.add(req.body, { stranger: !(await signedIn(req)) });
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(503).json({ ok: false, message: 'The error log is not available.' });
  }
};
