# Team module: several people on one project
*Read only when `kit.json` has `"team": true`. Tasks are issues for everyone (`kit/guides/tasks.md`); this adds what several people need.*

## Claims
- **Assigned = the claim; `in-progress` = a window is on it now.** "Let's code" takes the speaker's own assigned issue first (lowest P, then oldest), skipping `in-progress`. With none assigned it offers the top unclaimed one in one pop-up (**Claim #n (Recommended)** / **Pick another** / **Not now**) and assigns it before any code.
- **Before any code, three checks:** (a) **Needs:** an issue it names still open: unassign and say so (the summary already skips these). (b) **Overlap:** a file in its Files line also in another open assigned issue: stop, let the owner choose. (c) **The claim held:** read the assignees back right after assigning; anyone else on it got there first, so unassign and take the next.
- **Never work on an issue assigned to someone else.** Stopping early: comment where you got to, unassign, remove `in-progress`.
- **A claim goes stale after 3 days** with no commit or comment. The weekday sweep nudges once; after a day with no reply anyone may take it over. The owner can always reassign.
- **P labels follow `kit/guides/tasks.md`** (Claude sets them only for an order the owner OK'd), so the order never flips under a teammate. Say in the hand-off if you think it is wrong.

## Questions become ranked Discussions
Claude sessions cannot create or read Discussions, so two small workflows do it:
1. A question for a person goes in an issue made with the **Question** form (label `needs-input`), with one question, the options and what each costs, a **recommended default**, what waits on it, and a `Suggested rank: P1|P2|P3` line. Claude adds `needs-input` to an existing issue that gets stuck.
2. `open-discussion.yml` opens a Discussion, @-mentions the stakeholders (`.github/STAKEHOLDERS`, the author, the assignees) and links it on the issue.
3. An owner clicks **Mark as answer**; `discussion-answered.yml` copies it onto the issue as "Decision recorded" and removes `needs-input`. Whoever picks it up logs it in `docs/DECISIONS.md`.

| Rank | Answer wanted in | If nobody answers |
| :-- | :-- | :-- |
| P1 | 2 days | Waits for a person; listed in every session start |
| P2 | 7 days | The recommended default applies, only for work easy to undo; logged "default applied" |
| P3 | 14 days | The default applies; logged the same way |
Never set a question's P label, mark an answer or remove `needs-input` yourself. If the owner is in the session, ask in the pop-up instead and put the answer on the issue.

## Versions and reviews
- Changes go in `changes/*.md`, so parallel branches never clash; "release" names the version (`/release`).
- `.github/CODEOWNERS` asks the owners to review every pull request, so each reaches their notifications. Merging still waits only for **Checks pass** unless the owner adds a review rule.

## One-time
Settings > Features > **Discussions** on; optional category **Decisions** (Question/Answer format) with the Actions variable `DISCUSSION_CATEGORY=Decisions`. Each person turns on the GitHub app's notifications for issues assigned to them. Before relying on it, run one cycle with two people at once (two claims, one finish, one release) and note anything that clashed.
