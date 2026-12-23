# All projects at once (`template/fleet.js`)
*For Claude, in a session on the template repo. Why: a kit update used to take one session per project, and nothing showed what was waiting on the owner across all of them.*

The list is `template/PROJECTS.json`, in the order updates go out. The first project is the pilot. Add a project there when it is created or moved onto the kit.

## Where things stand: `node template/fleet.js status`
One line per project, read from GitHub: kit version (and whether it is behind), live or not, the owner's open steps, health problems, answers wanted, pull requests that have not merged, and an estimate of GitHub minutes used this month. Add `--md` for a table. Show the owner the result as a table; where the session can publish a page, publish one so it opens on the phone.
- A session reaches only the repos attached to it. A project listed as NOT REACHABLE needs attaching first; never guess its state.
- The minutes are an estimate (one per workflow run that was not skipped). The real number is under github.com > Settings > Billing and licensing > Usage, which only the owner can open.

## Update every project: `node template/fleet.js update --root <folder>`
`<folder>` holds one checkout per project, named after its repo, each attached with push access.
1. **Dry run first, always:** add `--dry-run`. It skips any project that is not ready (unsaved changes, unfinished move, already up to date) and says why, then prints the changelog since the oldest project's version. Read that once. Anything that needs the owner's choice goes to them (`/decide`) before the real run.
2. **The real run** updates one project at a time, pilot first: copy the kit, run that project's checks, commit, push, open the pull request, turn on auto-merge. It **stops at the first project whose checks fail**, puts that project back as it was and says why. Fix the cause in the template, never in a project's kit folder, then run it again: projects already updated are skipped.
3. After the pull requests merge it takes the live look in each project and creates any new labels.
4. Only one project: `--only <repo name>`. Use this for a pilot, or when a session's command time limit is short.
5. Hand off with one line per project: pull request, merged or not, the live look's verdict, and anything skipped or stopped.

The owner's standing decision covers these pull requests like any other: they merge once Checks pass. Never send a kit version to projects that the owner has not asked to roll out.
