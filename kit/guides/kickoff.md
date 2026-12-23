# Kickoff: plan a new project and give it only what it needs
*For Claude. Work on a branch, never `main`. Rules for every question: `kit/guides/planning.md`.*

## 0. Crash course offer
One pop-up: **Start the crash course (Recommended for a first project)** / **I've done it before** / **Skip for now**. Whatever they answer, the setup in step 3 records the owner in `kit.json` `onboarded`, so it is not offered again; teammates who join later are offered it once by the session-start summary. Then straight into step 1 with no pause.

## 1. Groundwork (talk plus pop-ups, as many as it takes)
1. **Brainstorm:** the owner describes the idea in their words. Reflect it back in two sentences, then offer 2 or 3 directions as a pop-up.
2. **What would make it great:** suggest 3 to 5 ideas, including one bold "rule of cool" one. Each: **Version 1** / **Later (Recommended unless it is core)** / **Drop**. Later ones become `parked` issues after setup.
3. **Reality check, with numbers:** the closest two existing apps, how hard each piece is, rough monthly cost, what could sink it (store rules, privacy law, paid services). Search the web for these and name where each number came from; if this session cannot search, say the numbers are from memory and may be out of date. Then one pop-up: the smallest first version that still nails the moment.
4. **Look and feel** (anything with a screen): two or three mockups of the main screen, then one pop-up to pick (`kit/guides/planning.md`, rule 11). The pick goes in Standing decisions.

## 2. The questions (one pop-up each; skip what groundwork settled)
Not asked: when a change goes live. Every project merges and publishes by itself once Checks pass (`goLive: on-green`, Dan's standing decision for all projects); the host's rollback is the undo.
| # | Ask | Writes | Usual pick |
| :-- | :-- | :-- | :-- |
| 1 | The one moment it must nail, in a sentence | Mission | The moment used daily |
| 2 | Who is it for? | Mission | Just me for v1 |
| 3 | **How is it built and where does it run?** (the build approach, table below) | `--approach` | Phone web app on a host with previews |
| 4 | Language: Node or Python? | `--stack` | Node, unless the work is AI or data on the owner's machines |
| 5 | Three must-haves, and at least three not-in-v1 | Mission | Three at most |
| 6 | Data and privacy: what does it store, and is any of it personal? | `RULES.md` | Store as little as possible |
| 7 | Outside services and AI: each one's cost, free limits and the login it needs. Read `template/TOOLS-ON-HAND.md` first and offer what the owner already has | `.env.example`, later `tools/health.js` | Free tier plus a hard spending cap |
| 8 | Budget per month | Standing decisions | A number, even $0 |
| 9 | Will people use it (so errors they hit should be logged)? | `--users` | Yes if anyone but the owner uses it |
| 10 | Who writes code: just you with Claude, or others too? | `--team` | Just you, unless someone really will |
| 11 | Paid, personal or maybe? | `--use` | Maybe (keeps selling possible); licence all rights reserved |
| 12 | Three things you will check by hand to know v1 works | `RULES.md` real-device checklist | Tied to question 1 |

### Build approaches (question 3)
| Approach | Pick when | Modules it gets |
| :-- | :-- | :-- |
| `web-previews` | Phone or web app on Vercel, Cloudflare Pages, Netlify (previews and rollback built in) | none at first; health at go-live; error log if people use it |
| `web-no-previews` | Apps Script, an app store, any host without previews or rollback | deploy; health at go-live |
| `scheduled` | A job or bot that runs on a timer | scheduled; health at go-live |
| `own-machines` | Runs on the owner's computers (local AI, desktop app) | hardware |
| `tool` | A script, tool or library | none |
Any of these plus other coders: team. Optional for any app with a server: `selfship`, where the app asks GitHub for what its own AI can't settle and Claude writes it (`kit/guides/self-ship.md`); off unless asked for. Modules can be switched on or off later (`node kit/setup.js enable <module>`).

## 3. Set it up (after the recap is OK'd)
1. Write the Mission at the top of `docs/DECISIONS.md` and a Standing decisions line per answer. Then, before the next step removes the template's notes, run `node template/blocks/add.js list` and note every building block that fits this app's host: its task in step 4 copies proven code from the template repo (`template/blocks/README.md` there), where it would otherwise write the part again.
2. Run, with the answers: `node kit/setup.js init --name "<name>" --summary "<one sentence>" --approach <a> --stack <node|python> --users <yes|no> --team <yes|no> --use <paid|personal|maybe>`. It fills the names, resets the version and changelog, removes the template's own notes, installs only the modules the answers need and creates the labels.
3. Fill what is left by hand: `RULES.md` (privacy, real-device checklist), `.env.example` (names only), `tools/checks.js` (the build and test commands for the chosen tools), `README.md` run steps. Search for `<` to catch placeholders. The first issue that puts a screen or a result in place also writes the app test (`kit/guides/proof.md`, section 1), built on question 1's moment: say so in its Done when.
4. Create the first set as issues (`kit/guides/tasks.md`) in the order the owner OK'd in the recap, with P labels, a **Needs** line where a task builds on another, ending in a `checkpoint`. If it will be published, an early issue connects the host (previews from every branch, production from `main`), or writes `tools/deploy.js` for the deploy module. The `parked` ideas from groundwork become issues too.
5. `node kit/check.js` until `ALL GOOD`, push, open the pull request, ship it as KIT.md says.
6. Walk the owner through their one-time clicks one pop-up at a time: `kit/guides/github-setup.md`, plus a spending cap on every paid key from question 7, and the hardware test on each machine (hardware module).
7. When the app first goes live, an issue: run `node kit/setup.js go-live --url <the live address>`, fill `tools/health.js` (`kit/guides/health.md`, the live site check marked `alert: 'now'`), and do the live look's one-time setup (`kit/guides/proof.md`).
