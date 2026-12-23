---
name: release
description: Name a release: fold the unreleased changes into CHANGELOG.md and set the next version. Use when the owner says "release", "cut a release" or "name this version".
---
# Release
1. Pull `main`, then work on the branch the session gave you (or `release/<version>` if it gave none).
2. Read every `changes/*.md` except README. None: say there is nothing to release and stop.
3. Pick the version from the top of `CHANGELOG.md`: a new feature bumps the middle number (1.4.0 to 1.5.0), only fixes bump the last (1.4.0 to 1.4.1). A change that breaks saved data or how people use it is a pop-up question for the owner before the first number moves.
4. Add `## <version> — <YYYY-MM-DD>` at the top of `CHANGELOG.md` with all the lines, grouped and in plain words; delete those `changes/` files; set the same version in `package.json` (and `package-lock.json`).
5. `node kit/check.js`, push, open the pull request titled "Release <version>", and ship it as KIT.md says. Deploy-module projects: after it merges, the owner runs the deploy workflow (`kit/guides/deploy.md`).
