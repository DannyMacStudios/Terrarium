# GitHub setup: the one-time settings
*For Claude. Step 1 is the owner's standing decision for every project: run its command without asking. Step 2 onward: walk the owner through one pop-up per step, first asking once **Let me switch these on for you (Recommended)** / **I'll click them myself**. If GitHub refuses a command (a cloud session often lacks admin rights), give the owner the clicks. Nothing after step 1 without the owner's yes.*

## Per repository (about 3 minutes)
1. **Auto-merge and tidy branches.** `gh api -X PATCH repos/{owner}/{repo} -F allow_auto_merge=true -F delete_branch_on_merge=true`
   Clicks (in a web browser, not the GitHub phone app, which has no repo settings): github.com/{owner}/{repo} > **Settings** > **General** > scroll to **Pull Requests** > tick **Allow auto-merge** and **Automatically delete head branches**. Both save at once.
2. **Protect main** (after the first pull request's check has run green once, or every merge blocks waiting for it). `gh api -X POST repos/{owner}/{repo}/rulesets --input .github/rulesets/protect-main.json`
   Clicks: Settings > Rules > Rulesets > New ruleset > **Import a ruleset** > `.github/rulesets/protect-main.json`. It requires a pull request whose **Checks pass** is green and blocks deleting or force-pushing `main`; there is no bypass, for anyone. The session-start summary says SETUP MISSING until it is on.
3. **Actions permissions** (clicks only): Settings > Actions > General: **Allow OWNER, and select non-OWNER, actions**, tick **Allow actions created by GitHub**, nothing else; Workflow permissions **Read repository contents**, leave "create and approve pull requests" unticked. Our workflows use only `actions/*`, so nothing breaks and a poisoned third-party action can never run.
4. **Code security:** Settings > Code security > **Dependabot alerts** and **Dependabot security updates** on (free, no minutes). Leave version updates off: the monthly tune-up updates libraries one at a time with the check after each.
5. **Team module only:** Settings > General > Features > tick **Discussions**; check `.github/STAKEHOLDERS`.
6. **Deploy module only:** Settings > Environments > **stable**: Required reviewers = the owner, Deployment branches = `main`.

## Once per account (not per repo; the account tune-up re-checks it)
- **Spending cap:** profile picture > Settings > Billing and licensing > Budgets and alerts: Actions **$12 a month, "Stop usage when budget is reached"** ticked, alerts at 75% and 100%; every other product (Codespaces, Packages, LFS, Models) **$0 with stop usage**.
- **Your account:** Settings > Password and authentication: two-factor with a **passkey**, recovery codes kept off the phone. Collaborators get write access, never admin.
- **Phone:** GitHub app > Settings > Notifications on for Issues, Pull requests and Discussions; each repo **Watch > Custom** with the same three.

## What runs by itself, and what it costs (enforced by `node kit/check.js`)
| Workflow | Starts on | About per month |
| :-- | :-- | :-- |
| PR check (every project) | a pull request opened or updated | 1 minute per push |
| Health check (health module, after go-live) | daily | 30 |
| Question workflows (team) | `needs-input` label; an answer marked | 1 per question |
| Triage sweep (team) | weekdays | 22 |
| Deploy (deploy module) | the owner's click only | 2 to 5 per run |
| Anything else | a click only, unless `kit.json` workflowBudget lists it with a reason | as used |
Never a `push` trigger. Every job has a timeout and runs on Linux. A misbehaving workflow: Actions > the workflow > ... > **Disable workflow** (instant, undoable), then tell Claude.

## Workflow security (checked by `kit/lint-workflows.js`)
A pull request title or branch name is text anyone can write; pasted into a script, it runs as code. So: every workflow declares least-privilege `permissions:`; never `pull_request_target` or `workflow_run`; untrusted text reaches a script only through `env:`; third-party actions are pinned to a commit hash (today there are none); a self-hosted runner never serves a workflow that pull requests can start.
