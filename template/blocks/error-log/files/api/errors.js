// Server function: the morning health check reads the last day's errors here. Refuses anyone without the
// token ERROR_LOG_TOKEN (set in the host and as a GitHub secret, same value). Read-only. Shape: {"errors":[{time,version,where,message}]}
const crypto = require('crypto');
const log = require('./_errorlog');

const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, message: 'Use GET.' });
  const token = process.env.ERROR_LOG_TOKEN || '';
  if (token.length < 16) return res.status(503).json({ ok: false, message: 'The error log token is not set up yet.' });
  const auth = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  if (!same(auth, 'Bearer ' + token)) return res.status(401).json({ ok: false, message: 'Not allowed.' });
  const days = Math.min(30, Math.max(1, parseInt(req.query && req.query.days, 10) || 1));
  try {
    return res.status(200).json({ ok: true, errors: await log.recent(days) });
  } catch (e) {
    return res.status(503).json({ ok: false, message: 'The error log is not available.' });
  }
};
