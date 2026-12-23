// Publishes the app for hosts without previews (kit/guides/deploy.md). Belongs to the project.
// Called by .github/workflows/check-and-deploy.yml:  node tools/deploy.js --target beta|promote|rollback [--dry-run]
// Claude writes the real steps for this project's host as an early task; until then it refuses.
const target = (process.argv[process.argv.indexOf('--target') + 1] || '').trim();
console.error('tools/deploy.js has not been written for this host yet, so nothing was published (target: ' + target + ').');
process.exit(1);
