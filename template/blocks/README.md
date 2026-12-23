# Building blocks: proven parts, shared between apps
*For Claude. Why: each new app used to rebuild the same parts from a written guide, a little differently each time. A block is the working code from an app where it already runs live, with its test.*

## The rule
A part becomes a block only after it has run live in one of the owner's apps. Lift it, do not invent it: copy the app's own files, take out what is specific to that app, keep its test. Each block says which app proved it and what it fits (host, database).

## Using one in a project
With the template repo attached: `node <template>/template/blocks/add.js list`, then from the project's folder `node <template>/template/blocks/add.js <block>` (`--dry-run` first). It copies the block's files without overwriting anything, adds its setting names to `.env.example` and its test to `tools/checks.js`, notes it in `kit.json` under `blocks`, and prints the wiring left to do and the owner's steps. Open one `owner-step` issue per owner step.

After the copy the files belong to the project. A project carries only the blocks it asked for, so nothing is added to what a session reads.

## The blocks
| Block | What it is | Proven in | Fits |
| :-- | :-- | :-- | :-- |
| `error-log` | Errors users hit, logged with no personal data and read by the health check | Plant-Life | Vercel server functions and Supabase |
| `ai-call` | One server-side place that talks to an AI, with plain failure codes and daily turns per person | Plant-Life | Vercel server functions and Supabase sign-in |

## Adding a block
A folder here with `block.json` (name, version, about, provenIn, fits, files, env, check, wire, ownerSteps), the files under `files/`, and a `README.md` that says why it is worth copying. Its test must pass in a project straight after `add.js`, before any wiring, and must never call a real outside service. Add the block to `template/test-approaches.js` and to the table above. When a block improves, raise its `version`: `node template/fleet.js status` can then show which projects carry an older one.
