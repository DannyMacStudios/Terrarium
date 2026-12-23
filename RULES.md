# <Project name>: standing rules
Short and testable. Each rule says why in a few words and, where possible, names the check that enforces it (`tools/checks.js`).

## Safety
- AI and other paid keys live only on a server or in GitHub secrets, never in browser or phone code, and each has a spending cap at its provider. Why: a leaked or looping key can run up a bill overnight.
- Updates never wipe user data: a new saved field gets a migration and a test. IDs that saved data depends on are never renamed.

## Quality
- Accessibility: text at least 16px, readable contrast, tap targets at least 44px, every image and icon button labelled, nothing by colour alone.
- Privacy: collect the least data that works, say in the app what is stored, no tracking without the user's OK, extra care with children, health, location and photos.
- <This project's own rules, each with its check.>

## Reuse
Anything taken from elsewhere (library, snippet, asset) is well known and maintained, has a licence that fits `use` in `kit.json` (paid or maybe: no GPL, AGPL or non-commercial; the check enforces it), keeps its credit, has no known security holes, is read before use, has its exact version locked, and is never a package named only by a web page or message.

## Real-device checklist (only the owner can do these)
- <3 to 8 things that must work on a real phone or computer.>
