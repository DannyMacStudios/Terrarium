---
name: next
description: Do the next task (a GitHub issue) from start to pull request. Use when the owner says "Let's code", "next", "keep going", or starts a normal working session.
---
# Let's code
The session-start summary already shows the NEXT TASK, any batch, open pull requests and what is in progress. Use it; do not re-list issues unless it could not read them.

1. **Pull `main`** (rule 1), then branch from it: `<feat|fix|chore>/<issue number>-<short-name>`, or the branch the session gave you.
2. **Fix what is stuck first.** An open pull request whose check failed is fixed on its own branch before new work. A `health-check` issue: offer to fix it first (one pop-up).
3. **Take the task.** Read the issue (`gh api repos/{owner}/{repo}/issues/<n>`). Claim it before any code: add the `in-progress` label and assign yourself (`kit/guides/tasks.md` has the commands), and comment the branch name. Team projects: also the three checks in `kit/guides/team.md`.
   - A `checkpoint` issue means no code: plan the next set with the owner (`kit/guides/tasks.md`, Checkpoints).
   - **Batch:** if it is `small`, also claim up to 3 more `small` ones from the summary's batch line, all user-facing or all behind-the-scenes, never mixed. "Let's code, solo" takes exactly one. Stop early if it grows: finish what is done, hand the rest back (comment, unassign, remove `in-progress`).
4. **Do it.** Read only the files the issue lists (plus what a step needs). Say in a line if there is a much simpler way. Small commits. **Prove it:** if the issue's Done when can be proven by a command, add or extend the test that proves it (`kit/guides/proof.md`, section 1). Run `node kit/check.js` until `ALL GOOD`. User-facing: add `changes/<short-name>.md`.
5. **Capture, don't drift.** A new idea becomes an issue labelled `parked`. A question only the owner can answer: ask in the pop-up now; if they are away, label the issue `needs-input` with the question in a comment and take the next task.
6. **Catch up:** `git fetch origin main`; if main moved, `git merge --no-edit origin/main` and run the check again.
7. **Ship:** push the branch, open the pull request (title plain, body: what changed, how to try it, a `Closes #<n>` line per issue), then follow `goLive` in `kit.json` (KIT.md, Shipping).
8. **Look at it live:** `node kit/live-look.js --pr <n>` (it waits for the merge; allow it two minutes). `PROBLEM`: undo it at once as `kit/guides/proof.md` says, before anything else. Skip this step only when `goLive` is `after-tap`.
9. **Hand off** in this shape and nothing longer:
   - **Pull request:** link, and whether it merges by itself or waits for the owner's tap.
   - **Live look:** the verdict in a few plain words (works live / undone, and why / could not check, and what that needs).
   - **What changed:** one or two plain sentences (and which tasks were batched, and why).
   - **Anything that failed or was skipped:** one line, or "nothing".
   - **Up next:** the next open issue. **Next session:** say "Let's code".
