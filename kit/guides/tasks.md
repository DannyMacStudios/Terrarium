# Tasks are GitHub Issues
*Every project, solo or team. Why: an issue is claimed the moment it is taken, so two windows never pick the same task, nothing has to be merged to update the list, and the GitHub app shows it on a phone.*

## One issue = one task
Use the Task form (`.github/ISSUE_TEMPLATE/task.md`): **What and why**, **Done when** (one line a command or a screen can prove), **Files** (what it will touch), **Needs** (`#n`, `#n` or nothing: the task waits until those issues close), **Read only** (files a session may open). Bigger than one session: split it.

## Labels (created by `node kit/setup.js labels`; a missing one is created the first time it is used)
| Label | Means |
| :-- | :-- |
| `P1` `P2` `P3` | Order. "Let's code" takes the lowest P, then the oldest. No P = after P3. |
| `small` | Little reading and little code: batched with up to 3 others of the same kind. Never on a big build, a content set, anything needing a device or a hand step, or more than about 3 files. Claude labels it; the owner removes it to undo. |
| `claude-ready` | An agent could finish it alone: code or text only, a Done when a command proves, no decision, device, login, secret or payment. Safe to hand to an unattended session. |
| `in-progress` | A window is working on it now. Others skip it. |
| `blocked` | Waits on something outside the issues (a person, an account, a delivery). A task that waits on another issue just names it on its **Needs** line instead: "Let's code" skips it until that issue closes, with no label to keep up to date. |
| `owner-step` | A step only the owner can do (sign up, add a key, change a setting). Never taken by "Let's code"; the start summary lists them as the owner's steps, and a task that needs one names it on its **Needs** line. Write it so it can be done from a phone in one go: the direct link to the exact page, the clicks in order, about how long it takes, and "needs a computer" when the phone cannot do it. |
| `needs-input` | Waits on a person's answer, with the question in a comment. Solo: Claude asks the owner in the pop-up when they are in a session, and the start summary lists it until answered. Team: it also opens a Discussion that @-mentions `.github/STAKEHOLDERS` (`kit/guides/team.md`). |
| `checkpoint` | Stop coding and plan the next set. Planned with the owner, so "Let's code" takes it even if it also carries `owner-step` (leave that label off). |
| `parked` | An idea for later. Never taken by "Let's code". |
| `health-check` | Opened by the daily health check. Offered first. |

**Issues that are not tasks.** `kit.json` `notTasks` lists labels "Let's code" never takes (default `owner-step`). A project whose own jobs open issues (alerts, weekly summaries) adds their label there.

## Commands (cloud sessions have `gh`)
```bash
gh api 'repos/{owner}/{repo}/issues?state=open&per_page=100' --jq '.[] | select(.pull_request|not) | "#\(.number) \(.title) [\([.labels[].name]|join(","))]"'
gh api -X POST 'repos/{owner}/{repo}/issues/<n>/labels' -f 'labels[]=in-progress'          # claim
gh api -X POST 'repos/{owner}/{repo}/issues/<n>/assignees' -f "assignees[]=$(gh api user --jq .login)"
gh api -X DELETE 'repos/{owner}/{repo}/issues/<n>/labels/in-progress'                      # hand back
gh api -X POST 'repos/{owner}/{repo}/issues' -f title='...' -f body='...' -f 'labels[]=P2'  # new task
```
Merging a pull request whose body says `Closes #<n>` closes the issue, so a finished task needs no tidying. GitHub does this for any issue named after a closing word (close, fix or resolve, in any form) anywhere in the body, so name only the issues the pull request finishes that way; mention any other as "see #12".

## Checkpoints
Work goes in sets of about 5 to 10 issues, and each set ends with one `checkpoint` issue ranked last. When "Let's code" reaches it, or no task is open: write no code. Review the plan against the Mission and Standing decisions, the open `parked` ideas and the real-device checklist in `RULES.md`; walk the owner through the next set one pop-up at a time; then create the new issues with their P labels (the owner OKs the order), ending in a new `checkpoint`, and close the old one.

## Who sets the order
One rule everywhere: Claude proposes the order, the owner OKs it, then Claude sets the P labels. At a checkpoint the OK is the owner's answer in the pop-up; in a move to the kit, the pull request lists the order and auto-merges like any other (the owner's standing decision), and the owner can change any P label afterwards. After that, only the owner changes a P label (they can ask Claude to). Order inside a P label follows the issue number, and a chain of dependent tasks follows its **Needs** lines.
