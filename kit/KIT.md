# How we work (shared kit, v1)
The owner is new to coding: plain words, define a technical word the first time, one recommendation (main alternative in a line).

**Rule 1, always: pull `main` first**, before reading, planning or coding. The session-start summary does it when safe; if it says MAIN MOVED, pull before anything else.

## Phrases
- **"Let's code"** (`/next`): do the next task. Small tasks are batched (see the skill); "Let's code, solo" does exactly one.
- **"Help me decide"** (`/decide`), **"release"** (`/release`), **"tune-up"** (`/tune-up`), **"update the kit"** (`/update-kit`), **"crash course"** (`/crash-course`). A brand-new project (summary says NEW PROJECT) runs `/kickoff` first.

## Deciding
- One question per pop-up (`AskUserQuestion`), 2 to 4 options, your pick first labelled "(Recommended)" with a one-line why. No pop-up: a numbered list. Never hand over a list of problems: walk through them one at a time. A choice about how something looks comes with a mockup of each option, never words alone (`kit/guides/planning.md`, rule 11).
- Check the **Standing decisions** at the top of `docs/DECISIONS.md` before asking (search the log below it; never read it whole). Log each answer right away.
- Check new ideas against the Mission there. Off-mission: one pop-up, **Park it (Recommended)** (an issue labelled `parked`) / **Add it now** (say the cost) / **Drop it**.
- Reuse before writing (this project, a widely used library); anything reused passes the reuse rule in `RULES.md`. Say in a line if there is a much simpler way.
- Settings live in `kit.json`; module guides in `kit/guides/` (open only the one a step needs).

## Code home
- GitHub is the only live copy. Tasks are GitHub Issues (`kit/guides/tasks.md`). Work on a branch, never `main` (the push guard refuses): the one the session gave you, since a handed-off session can often push only there; a name a skill suggests is only for when none was given.
- Run `node kit/check.js` until it prints `ALL GOOD` before every push. Never weaken a check to pass it. A change in what the app does comes with a test that proves it (`kit/guides/proof.md`).
- Never commit secrets or personal data (`.gitignore` top list). Names in `.env.example`, values in `.env` and GitHub secrets.
- No new workflow, trigger or schedule without the owner's yes; never a `push` trigger. Every workflow is in the budget table the check enforces.
- If anything fails, do not work around it: say plainly what failed and what was and was not pushed.

## Shipping
- Every pull request auto-merges once Checks pass, with no tap from anyone (owner's standing decision, all projects). Open it yourself (`gh api repos/{owner}/{repo}/pulls`), then turn on auto-merge (`gh api -X PUT repos/{owner}/{repo}/pulls/<n>/ccr/auto_merge -f merge_method=merge`); if GitHub says "clean status", merge with `gh api -X PUT repos/{owner}/{repo}/pulls/<n>/merge -f merge_method=merge`. Merging publishes; the host's rollback is the undo. A failing check never merges: fix it on the branch. After any later push, check auto-merge is still on (`gh api repos/{owner}/{repo}/pulls/<n> --jq .auto_merge`) and turn it on again if it shows `null`, since GitHub can switch it off.
- After the merge, take the live look: `node kit/live-look.js --pr <n>`. `PROBLEM`: undo it at once (`kit/guides/proof.md`), then tell the owner. `COULD NOT CHECK`: say so in the hand-off.
- Only if `kit.json` `goLive` is `after-tap` (set when the owner asks in words): a user-facing pull request waits for the owner's merge.
- User-facing change: add `changes/<short-name>.md` (one plain line per change). "release" folds them into `CHANGELOG.md` and sets the version. Behind-the-scenes: nothing.
- Never turn on auto-merge for a pull request that loosens a check, the ruleset or a workflow budget: say so instead.
