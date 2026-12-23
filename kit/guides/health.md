# Daily health check (health module)
*Switched on at go-live with `node kit/setup.js go-live --url <the live address>`, never before, so an unfinished project costs no minutes and sends no alarms.*

Each morning GitHub runs `kit/health-check.js` against the project's list in `tools/health.js`: the live site, each login and paid key, outside services, and (error-log module) errors users hit. It stays quiet unless something is really wrong:
- a check whose secret is not set yet is **waiting for setup**, never a failure;
- a problem is reported only when the **same check fails two runs in a row** (a one-off blip, like a site answering "too many requests", is ignored);
- the one exception is a check marked **`alert: 'now'`**, meant for the live site itself: three tries in the same run, then reported that morning, because a site that is down cannot wait a day;
- the error log counts only above its `max` (default 3 a day).
Then it opens one `health-check` issue (email and phone push) with a plain summary and a prompt to paste to Claude, adds to that issue while it stays broken, and **closes it by itself** once everything passes.

## Adding a check
One entry in `tools/health.js` per thing the app depends on (the file explains the types). A check names a secret as `${NAME}`; add the secret in GitHub (Settings > Secrets and variables > Actions) and the workflow passes it in by itself, hidden from the report. Keep checks cheap: a key check calls a free endpoint (a model list, not a generation).

Test it: Actions > Daily health check > Run workflow, or `node kit/health-check.js` with the secrets in `.env`.
