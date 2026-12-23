# Jobs on a timer (scheduled module)
*A job or bot that runs by itself: a daily fetch, a weekly summary, a reminder.*

1. **Run it on the host's own scheduler first, not GitHub Actions.** Cloudflare Workers Cron Triggers, Vercel Cron Jobs, Supabase scheduled functions and Google Apps Script time triggers are free or nearly so and cost no Actions minutes. The job's code lives in the project; the schedule lives in the host's config file (`wrangler.toml`, `vercel.json`, the Apps Script trigger).
2. **Only if the host has no scheduler**, an Actions workflow may run it. It needs the owner's yes and a line in `kit.json` under `workflowBudget`, for example `"daily-job.yml": { "triggers": ["schedule", "workflow_dispatch"], "maxTimeout": 5, "crons": 1, "reason": "no host scheduler; about 30 minutes a month" }`. `node kit/check.js` then holds it to that: one schedule line, the timeout, Linux, no push trigger.
3. **Make the job safe to run twice** (a retry or a late start must not double-post or double-charge), and have it record when it last succeeded where the health check can read it (a status endpoint or a row), so a job that silently stops is caught once the project is live.
4. **Free-tier limits** go in the issue that builds the job: requests per day, minutes per run, rows stored. Anything paid gets a spending cap first.
