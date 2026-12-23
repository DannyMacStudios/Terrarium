# Terrarium: standing rules
Short and testable. Each rule says why in a few words and, where possible, names the check that enforces it (`tools/checks.js`).

## Safety
- AI and other paid keys live only on a server or in GitHub secrets, never in browser or phone code, and each has a spending cap at its provider. Why: a leaked or looping key can run up a bill overnight. (Today the game has no keys at all.)
- Updates never wipe user data: a new saved field gets a migration and a test. IDs that saved data depends on are never renamed. Check: the save tests in `game/world.test.js`.

## Quality
- Accessibility: text at least 16px, readable contrast, tap targets at least 44px, every image and icon button labelled, nothing by colour alone.
- Privacy: collect the least data that works, say in the app what is stored, no tracking without the user's OK, extra care with children, health, location and photos.
- The game works with no network after it loads: no AI call, no server, no outside font, script or picture. Why: kids may play it, and it must cost nothing. Check: "The game asks the internet for nothing" in `game/world.test.js`.
- The rules of the world live in `game/world.js` and never touch the screen, so every rule can be tested by a command. Drawing lives in `game/draw.js`.
- The repo is public: nothing personal about anyone in code, issues, pull requests or commit messages.

## Work windows
- One window = three small changes in one pull request, then a before and after report with the scorecard (`node tools/scorecard.js`, explained in `docs/SCORECARD.md`) and a new entry in `docs/WINDOWS.md`.
- A window starts only on the owner's go, and the owner's keep or undo decides it. Undo reverts that window's pull request.
- After each window: play-test, then file up to three issues labelled `complaint`, each written as a complaint from something in the jar, with a plain **Done when** line. Do not work on them until the next window is approved.

## Reuse
Anything taken from elsewhere (library, snippet, asset) is well known and maintained, has a licence that fits `use` in `kit.json` (paid or maybe: no GPL, AGPL or non-commercial; the check enforces it), keeps its credit, has no known security holes, is read before use, has its exact version locked, and is never a package named only by a web page or message.

## Real-device checklist (only the owner can do these)
- On a phone, the whole jar and the Mist button fit on the screen with no sideways scrolling.
- The snail can be seen moving within a few seconds of opening the page.
- Tapping **Mist the jar** shows drops and the soil reading goes up.
- Close the page, open it again: the fern and the snail are where they were, or further along.
