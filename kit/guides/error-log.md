# Live error log (errorlog module)
*Read only when setting up or changing the error log.*

📘 **Concept: error log.** When something goes wrong for a user (a button that fails, a page that crashes), the app writes a short note about it in its own storage. Each morning the health check reads the last day's notes and, if there are more than a few, tells the owner. You find out about problems without anyone having to report them. Free: it uses storage the app already has, and no outside service.

**On Vercel with Supabase, do not write it again:** the template has it as a ready, tested building block lifted from Plant-Life. With the template repo attached, run `node <template>/template/blocks/add.js error-log` and follow what it prints (`template/blocks/README.md`). The rest of this guide is for other hosts, and for understanding what the block does.

## What one entry holds (and nothing more)
`time`, `version` (from the version field), `where` (screen or action, like "save button"), `message` (the error text, cut to 300 characters).
**Never** names, emails, what the user typed, location, or anything that identifies a person. Delete entries older than 30 days. *Why:* an error log full of personal data is a privacy problem of its own.

## Three parts, fitted to the project at kickoff
1. **Catch:** one handler that catches errors the app did not expect and writes an entry. Also catch errors in each important action (save, sign-in, sync).
   - Browser code: `window.addEventListener('error', …)` and `window.addEventListener('unhandledrejection', …)` send the entry to the app's own server or Apps Script web app (never straight to a database with a key in the page: anything in browser code is public).
   - Apps Script: wrap each entry point in `try { … } catch (e) { logError('where', e); throw e; }`; `logError` appends a row to an `Errors` sheet tab.
   - Server code (Node, Python): the framework's error handler writes the entry.
   - No server at all (a plain static site): skip this part, or use the host's free functions if it has them.
2. **Store:** the app's own storage: a sheet tab, a database table, a file. Cap it (for example 500 entries) so a loop of errors cannot fill it.
3. **Report:** a small read-only address that returns the last day's entries as JSON, `{"errors":[{"time":"…","version":"…","where":"…","message":"…"}]}`, and refuses anyone without the token `ERROR_LOG_TOKEN` (a GitHub secret, and a setting in the app). Then add the `errors` check to `tools/health.js` (it names `${ERROR_LOG_TOKEN}`; the workflow passes the secret in by itself). It counts as a problem only above its `max` errors a day (default 3). Entries whose place or message says "test error" (`ignore` names other text) never count toward that. What a test error does is the check's `tests` setting: `'note'` (default) shows it in the run's log, so a manual run proves the log works with no alarm; `'alert'` sends the alarm at once, marked as a test, so the button proves the alert reaches the phone (the issue closes by itself on the next clear run).

## Done when
A deliberate test error (for example a hidden "test error" action only the owner can trigger) shows up in the next manual run of the health check, and the entry holds no personal data.
