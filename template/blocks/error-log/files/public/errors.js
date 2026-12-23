// Tells the app's own server when something goes wrong, so the morning health check can report it (building block "error-log").
// 📘 Only three things are sent: the app version, where it happened and the error text. Never names, emails,
// what you typed or your location; the server also scrubs the text again before saving it.
(function () {
  // Set window.APP_VERSION before this file loads (one line in index.html, kept equal to package.json by "release").
  const VERSION = String(window.APP_VERSION || 'unknown');
  const seen = new Set();
  let sent = 0;

  // Sends one note. Resolves true when the server kept it; never throws (an error reporter must not cause errors).
  function send(where, message) {
    // The sign-in pass goes along when there is one, only so the server knows this is one of the app's own people.
    const headers = { 'Content-Type': 'application/json' };
    // Optional: window.APP_ERRORS_AUTH = () => 'Bearer <the signed-in pass>' (or '' when signed out).
    try { const a = typeof window.APP_ERRORS_AUTH === 'function' ? window.APP_ERRORS_AUTH() : ''; if (a) headers.Authorization = a; } catch (e) { /* not signed in */ }
    return fetch('/api/log-error', { method: 'POST', keepalive: true, headers,
      body: JSON.stringify({ version: VERSION, where: String(where), message: String(message) }) })
      .then(r => r.ok).catch(() => false);
  }

  // For errors the app did not expect. At most 5 per page load, and the same one only once, so a loop cannot flood.
  function report(where, err) {
    try {
      const message = err && err.message ? err.message : String(err == null ? '' : err);
      const key = where + '|' + message;
      if (sent >= 5 || seen.has(key)) return;
      seen.add(key);
      sent++;
      send(where, message);
    } catch (e) { /* ignore */ }
  }

  window.addEventListener('error', ev => report('page error', ev.error || ev.message));
  window.addEventListener('unhandledrejection', ev => report('background task', ev.reason));
  window.AppErrors = { report, send, version: VERSION };
})();
