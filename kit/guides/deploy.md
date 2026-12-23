# Deploy by click (deploy module)
*For hosts with no branch previews or rollback of their own: Google Apps Script, app stores, a plain server. Hosts like Vercel or Cloudflare Pages do not need this: merging publishes and their rollback is the undo.*

**How it works.** Merging publishes nothing. The owner runs **Actions > Check and deploy > Run workflow** on `main`:
1. Target **beta**: checks, then publishes to the test copy. The owner tries it on a real device.
2. Target **promote**: publishes the same version to real users and tags it `v<version>` (stable needs the owner's approval tap: `kit/guides/github-setup.md`, step 6).
3. Target **rollback**: puts the previous tag (or the version typed in) back for real users, without moving tags.
"Rehearsal only" is ticked by default: everything except the final upload. Untick it to really publish.

**`tools/deploy.js` belongs to the project.** It is called as `node tools/deploy.js --target beta|promote|rollback [--dry-run]` and must: publish to the right copy, refuse `promote` unless beta holds the same version, honour `--dry-run`, and read its tokens from secrets (names in `.env.example`). Until Claude writes it for the host (an early issue), it refuses. On GitHub's free plan with a private repo, environment secrets are not available: use repository secrets with different names for beta and stable.
