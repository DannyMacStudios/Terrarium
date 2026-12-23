# Template decisions
*Decisions about the template and its kit. A project's own decisions live in its `docs/DECISIONS.md`. Newest first.*

## Standing decisions
- 2026-12-22: 1.0 is a clean start in the same repo: fresh changelog and decision log; git history stays.
- 2026-12-22: Tasks are GitHub Issues for every project, solo too.
- 2026-12-22: Shared parts live in one `kit/` folder replaced whole on update; project choices live in `kit.json`.
- 2026-12-22: Every pull request in every project, the template included, auto-merges once Checks pass (`goLive: on-green`), with auto-merge and branch tidy-up switched on in each repo. Kickoff no longer asks. A failing check never merges. (Replaces the per-project go-live question.)
- 2026-12-22: The health check is installed only at go-live, ignores what is not set up yet, and reports a check only after two failures in a row.
- 2026-12-22: No playbook; template-only notes stay in `template/` and are never copied into projects.
- 2026-12-22: One account-wide tune-up from the template repo; a project's tune-up updates only its libraries and kit. The crash course is offered at kickoff and the owner decides; nothing is tracked per repo.
- 2026-12-22: The required "Checks pass" check runs on GitHub (about 1 minute per pull request), not reported by the session itself.
- 2026-12-23: Every project carries an app test, and every merge is followed by a live look that undoes a change that broke the live app (`kit/guides/proof.md`).
- 2026-12-22: Existing projects move to 1.0 by swapping the whole setup layer for the kit, one repo at a time, a low-stakes pilot first, each in its own pull request (`template/MIGRATE.md`).

## Log
### 2026-12-23: Building blocks
- **Asked:** part of Dan's "All the above actually" (the review's improvement 3).
- **Built:** `template/blocks/` with `add.js` and two blocks lifted from Plant-Life after reading its code: `error-log` and `ai-call`. Each keeps Plant-Life's own test, with the parts about Plant-Life's pages taken out.
- **Rule:** a part becomes a block only after it has run live in one of the owner's apps.
- **Held back:** the feedback button that opens a GitHub issue. It is new, not proven anywhere, and it would put text typed by users in front of sessions that can change the live app, so it needs its own safety design first (issue in this repo).
- **Limit:** both blocks fit Vercel with Supabase. Next-Hot-Thing (Cloudflare) and Game Plan (Apps Script) cannot use them as they are.

### 2026-12-23: One command for all projects
- **Asked:** part of Dan's "All the above actually" (the review's improvement 2).
- **Built:** `template/fleet.js` with `status` (read from GitHub, no checkouts needed) and `update` (dry run on all, then one project at a time, stopping at the first failed check), the project list `template/PROJECTS.json`, and `template/FLEET.md`. Template-only, so projects carry none of it.
- **Tried for real:** `status` against all seven listed projects on Dec 23. `update` only against stand-in projects: no real project was updated, because Dan has not asked for a rollout.
- **Limit:** the minutes figure is an estimate (one per workflow run that was not skipped); the real number is on the owner's billing page. A session reaches only the repos attached to it.

### 2026-12-23: Small fixes after the review
- **Asked:** part of Dan's "All the above actually" (the review's small fixes and planning changes).
- **Decided:** an update keeps `goLive: after-tap`; mockups for every choice about a look (Dan has asked for this more than once); kickoff reads the toolbox and sources its numbers; owner steps are written for the phone. The template's own open work now lives as issues in this repo, like every project's.
- **Left for the "one command for all projects" piece:** refreshing `template/TOOLS-ON-HAND.md`, since that needs every project repo attached.

### 2026-12-23: Proof it works
- **Asked:** After a critical review (Doc "App template: critical review and where to take it next"), which of four ideas to build first.
- **Decided:** Dan: "Proof it works", then "All the above actually". So this first, then one command for all projects, shared building blocks and the small fixes, each in its own pull request, none pushed to projects until he asks.
- **Built:** the app test (`tools/smoke.js`, run by the check), the live look after every merge (`kit/live-look.js`), and the same-morning alarm for checks marked `alert: 'now'`. Auto-merge stays exactly as decided on 2026-12-22.
- **Limit:** a cloud session may not open most outside addresses, so until the owner allows the live address in the environment's network settings, the live look relies on the host's report on GitHub. A host that reports nothing there, with no allowed address, leaves the look saying "could not check".
- **Kept out (Claude's call, easy to change):** running the live look as a GitHub workflow (about one more minute per merge, and minutes are short until mid-January).

### 2026-12-23: Self-shipping as an optional module
- **Asked:** Dan, in the plant-life channel: the pattern "could be used across many applications"; add it "Once it's proven".
- **Decided:** proven by Plant-Life (care-guide request to merged pull request, untouched, Dec 23), so it ships as module `selfship`, off unless a project turns it on. The owner's steps (token, host setting, scheduled task) are written out, never done by Claude.
- **Kept out:** Plant-Life's photo check, not proven yet.
- **Limit:** the one-folder rule is enforced by the check for pull requests titled with the writer's prefix; a writer talked into another title is stopped only by the other guardrails (checked title, no connectors, the folder's own content check).

### 2026-12-22: Auto-merge everything
- **Asked:** Dan: "Automerge everything. That's a directive across the board."
- **Decided:** every pull request merges by itself once Checks pass, in every project and the template; kickoff drops the go-live question; session start flags a repo where auto-merge or branch tidy-up is off.
- **Kept:** the "Checks pass" ruleset, so a failing check never merges; a pull request that loosens a check, the ruleset or a workflow budget is still flagged rather than auto-merged.

### 2026-12-22: The 1.0 rebuild
- **Asked:** After a cold review (Doc "App template teardown and rebuild"), how should the template be rebuilt? Seven questions, one at a time.
- **Decided:** Dan took every recommended option (the Standing decisions above), then asked for a clean 1.0 in the same repo and a migration path for existing repos, pilot first.
- **Why:** Session start was reading 15,000 to 20,000 tokens of rules; the same rule lived in up to six files and drifted; copy-and-merge updates did not scale; the health check failed most days on things not set up yet; pull requests merged too fast to try a preview.
- **Turned down:** keeping the to-do file for solo projects; hand-merged updates; a brand-new repo; Claude-reported checks.
- **Revisit if:** a kit update ever needs hand-merging, or a session start goes back over about 3,000 tokens.
