# Building block: error log
*Lifted from Plant-Life, where it has run live since December 2026. Fits an app with server functions in `api/` (Vercel) and a Supabase database. For any other host, follow `kit/guides/error-log.md` and use these files as the model.*

**What you get:** when something goes wrong for a user, the app sends its own server a short note (version, where, the error text). The server strips anything personal, stores it in a locked table, and the morning health check reads the last day and tells the owner if there are more than a few.

**Why it is worth copying, not rewriting:** the parts that are easy to get wrong are already right and tested here.
- Entries are scrubbed of emails, sign-in passes, long codes and web address extras, and cut to 300 characters.
- Someone who is not signed in cannot put their own words in the log: only the app's own place names and a few known browser errors are kept. The health report is read by Claude sessions that can change the live app, so this closes a way to slip instructions in.
- The read address refuses anyone without the token, and refuses to work with a weak one.
- The table keeps 30 days and 500 entries at most, so a loop of errors cannot fill it.
- The app's catcher sends at most 5 errors per page load and the same one only once.

**After `add.js` copies it:** do the wiring and owner steps it prints (they are in `block.json`), then add checks for this app's own wiring to the bottom of `tools/test-error-log.js`.
