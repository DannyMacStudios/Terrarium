# Decisions
*Newest first. Written the moment the owner answers. Only the owner reopens a decision.*

## Mission
- **Mission:** A tiny living world in a glass jar, for the owner and later for kids and friends by link. The moment it must nail: you open the jar and, within seconds, see that something is alive and has changed since you last looked.
- **Version 1 must-haves:** a plant that grows; a creature that moves; the world saved on the player's own device.
- **Not in version 1:** accounts or sign-in; any server, database or AI call while playing; sharing or multiplayer; sound; anything that collects data about the player.

## Standing decisions
*One line each, the current answer only. Read this; search the log below instead of reading it.*
- 2026-12-23: The game is built in **work windows**. One window = three small changes in one pull request, then a before and after report. No window starts without the owner's go.
- 2026-12-23: **The owner's keep or undo vote judges each window.** The scorecard (`docs/SCORECARD.md`) only advises. Undo = revert that window's pull request, only on the owner's word.
- 2026-12-23: A window's to-do list is **creature complaints**: after a play-test, what is broken or dull is filed as GitHub issues written as a complaint from something in the jar (label `complaint`).
- 2026-12-23: Look: **a glass jar seen from the side** (soil at the bottom, plants growing up, creatures moving). Phone first.
- 2026-12-23: Hosting: **GitHub Pages**, served straight from `main` (the repo's top folder). The repo is public, so nothing personal goes in code, issues or pull requests.
- 2026-12-23: The game **never calls Claude or any AI while it is played**, has no login and sends nothing anywhere. The only thing kept is the world, saved on the device.
- 2026-12-23: Plain web page, no libraries: HTML, CSS and JavaScript only, drawn as SVG (a picture made of shapes that stays sharp at any size). Budget: $0 a month.
- 2026-12-23: One repo for this game alone.

## Log
<!-- Copy for each decision, newest at the top:
### YYYY-MM-DD: short title
- **Asked:** the question, one line
- **Decided:** the answer (say "owner delegated" if they said "you pick")
- **Why / turned down / revisit if:** one line each
-->

### 2026-12-23: Kickoff defaults taken without asking
- **Asked:** not asked. The owner settled the plan in six answers (below) and asked for the kickoff to stay minimal.
- **Decided:** defaults, each easy to change later: for the owner first and shared by link later; no libraries; $0 budget; no error log (there is no server to send errors to); one coder with Claude; `use: maybe` with all rights reserved; build approach `web-previews` with no modules.
- **Why / turned down / revisit if:** GitHub Pages has no preview links, but merging publishes and reverting the pull request is the undo, which is how the kit treats `web-previews`; the click-to-deploy module would add a workflow nobody needs. Revisit if the owner wants a different licence, an error log, or previews.

### 2026-12-23: Where it is hosted
- **Asked:** Vercel (free) or GitHub Pages?
- **Decided:** GitHub Pages. The owner made the repo public, which makes Pages free.
- **Why / turned down / revisit if:** nothing to connect and no second account. Served from the `main` branch so no deploy workflow is needed. Revisit if previews of unmerged work are wanted.

### 2026-12-23: Where a window's to-do list comes from
- **Asked:** creature complaints filed as issues after a play-test, or a plain bug list?
- **Decided:** creature complaints.
- **Why / turned down / revisit if:** the list comes from playing the game, and it reads as part of the world. Plain bug list turned down.

### 2026-12-23: Who judges a window
- **Asked:** the owner's keep or undo vote with a scorecard that advises, or the scorecard alone?
- **Decided:** the owner's vote decides.
- **Why / turned down / revisit if:** a scorecard written by the builder cannot be the judge of the builder's work.

### 2026-12-23: The look
- **Asked:** jar side view, garden plot grid, or pond? (shown as mockups)
- **Decided:** jar side view.

### 2026-12-23: Window size
- **Asked:** three changes in one pull request, or one change?
- **Decided:** three changes, then report and ask before the next window.

### 2026-12-23: Where the code lives
- **Asked:** its own repo, or a folder in a shared experiments repo?
- **Decided:** one repo for this game.
