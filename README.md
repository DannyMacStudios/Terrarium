# Terrarium
A tiny living world in a glass jar that grows a little every work window. It runs entirely on the player's own device.

Open the page and there is a jar: soil, a fern and a snail. Keep the soil damp and the fern grows; let it dry and the snail tucks into its shell. Close the page and the jar carries on without you for a while.

- **No login, no accounts, nothing sent anywhere.** The only thing kept is your jar, saved in your own browser.
- **No AI while you play.** The game is plain code. Claude only works on it between versions, in work windows the owner approves.

## How it grows
The game is built in **work windows**: three small changes in one pull request, then a before and after report. The owner's keep or undo decides each window. What to do next comes from **creature complaints**: after a play-test, whatever is broken or dull is filed as an issue written by something in the jar. The history is in `docs/WINDOWS.md`, the measurements in `docs/SCORECARD.md`.

## Work on it from anywhere
Open a Claude Code session on this repo (phone, tablet or browser) and say **"Let's code"**. Nothing to install. New to this? Say **"crash course"** first.

## Run it on your own computer (optional)
1. Install Node.js 22 and clone the repo.
2. `npm ci` (there are no libraries to fetch; this only switches on the push guard).
3. Open `index.html` in a browser. That is the whole game: there is nothing to build and no settings or keys.
4. `node kit/check.js` runs every check; `node tools/scorecard.js` prints the scorecard.

## How it is organised
- The game: `index.html` and `game/`. The rules of the world are in `game/world.js` (no screen in there, so every rule is tested), the drawing in `game/draw.js`, the page glue in `game/app.js`.
- Tasks: this repo's GitHub Issues. Decisions and the mission: `docs/DECISIONS.md`. Project rules: `RULES.md`. Settings: `kit.json`.
- `kit/` is the shared kit from the app template (checks, session start, guides). It is replaced whole by "update the kit"; this project's own files are never touched by it.
- Say "Let's code", "help me decide about …", "release", "tune-up" once a month, and "crash course" any time.

## Licence
All rights reserved. There are no third-party assets or libraries.
