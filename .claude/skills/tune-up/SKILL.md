---
name: tune-up
description: The monthly tune-up. In a project, update its libraries and kit; in the template repo, the account-wide check of minutes, billing, secrets and toolbox. Use when the owner says "tune-up", "update everything", "maintenance", or the session-start summary says TUNE-UP DUE.
---
# Monthly tune-up
Pull `main` first, then work on the branch the session gave you (or `chore/tune-up-<YYYY-MM>` if it gave none). Do every step yourself; ask the owner only where it says so, one pop-up at a time.

## In a project (session-start does not say THIS IS THE TEMPLATE REPO)
1. **Libraries:** update each to its latest version that keeps the checks passing (`npm outdated`, then `npm install <name>@latest`; `pip list --outdated` for Python), one at a time, `node kit/check.js` after each. Then `npm audit` (or `pip-audit`) and fix the same way. A big jump (2.x to 3.x) that breaks the checks: put it back and open an issue for it.
2. **Actions versions:** the kit's own workflows come up to date through step 3. Any workflow the project owns (listed in `kit.json` workflowBudget): bump each `uses:` to its current major version.
3. **Kit:** if the template repo is attached, compare its `kit/manifest.json` version with `kitVersion` in `kit.json`; newer: offer `/update-kit`.
4. **Branches:** list remote branches already merged (`git branch -r --merged origin/main`); ask once whether to delete them (the owner clicks, or Claude deletes if the owner says so).
5. Set `lastTuneUp` in `kit.json` to today, run the check, open the pull request, ship as KIT.md says.

## In the template repo: the account tune-up (once a month for all projects)
1. **Where things stand:** `node template/fleet.js status --md` (`template/FLEET.md`) and show the owner the table. Then **minutes and billing:** ask the owner for the real numbers under github.com > Settings > Billing and licensing > Usage (Actions minutes, anything else above zero), since the table's minutes are only an estimate. Log one line in `template/TUNE-UP.md`. Over about 1,500 minutes: say so and propose what to trim, starting with the project the table shows using most.
2. **Secrets and people:** ask once whether any project's secrets or collaborators should go (only the owner removes them; give the clicks).
3. **Toolbox:** refresh `template/TOOLS-ON-HAND.md` as its "How to refresh" says.
4. **Projects:** the table from step 1 marks the ones behind on the kit. Offer to update them all in one go (`node template/fleet.js update`, dry run first; `template/FLEET.md`), after the owner's yes.
5. Update the template's own `kit/workflows/` action versions, run the check, open the pull request.
