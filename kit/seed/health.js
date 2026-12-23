// This project's health checks, run each morning by kit/health-check.js once the project is live.
// Belongs to the project: kit updates never touch it. Add one entry per host, login, service and key
// the project depends on. A check whose secret is not set yet waits quietly; a problem is reported
// only when the same check fails two runs in a row (or, for a check marked alert: 'now', that same morning).
// Types:
//   url      passes if the address answers 200 OK (and contains `expect`, one text or a list where any one will do)
//   env      passes if a setting or secret is filled in (never prints it)
//   command  passes if the command succeeds
//   errors   reads the app's error log (kit/guides/error-log.md); a problem above `max` errors a day (default 3).
//            Entries saying "test error" never count (`ignore: 'text|other'` names more). tests: 'note' (default) only
//            logs them; tests: 'alert' sends the alarm at once, marked as a test, to prove it reaches the phone.
// alert: 'now' on a check (use it for the live site itself, nothing flaky): three tries in the same run, then
//            reported that morning instead of waiting for a second day.
// `${NAME}` in url or headers is replaced by the secret NAME, which .github/workflows/health-check.yml must pass in.
// `hint` is one plain line on what a failure usually means.
module.exports = [
  // { name: 'Live site opens', type: 'url', alert: 'now', url: 'https://<your-site>', expect: '<a word on the home page>', hint: 'The host is down or the last publish broke the page.' },
  // { name: 'Claude API key works', type: 'url', url: 'https://api.anthropic.com/v1/models',
  //   headers: { 'x-api-key': '${ANTHROPIC_API_KEY}', 'anthropic-version': '2023-06-01' }, hint: 'Key revoked, or the spending cap or billing stopped it.' },
  // { name: 'Users hit few errors', type: 'errors', url: 'https://<your-app>/errors?days=1', headers: { Authorization: 'Bearer ${ERROR_LOG_TOKEN}' }, max: 3 },
];
