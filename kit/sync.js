// Updates this project's shared kit from the template: every path the template's kit/manifest.json
// marks as "owned" is replaced whole, kit paths the new version dropped are removed, then
// `node kit/setup.js apply` reinstalls what kit.json switches on. Project files are never touched (one exception:
// apply removes the template's own unused DEPLOY_TOKEN line from .env.example when the deploy module is off),
// and nothing on GitHub changes until the update merges.
//   node kit/sync.js <template folder> [--dry-run] [--no-github]   run from the project's folder
//   node <template>/kit/sync.js <template folder> --project <project folder>   same, from anywhere
// 📘 This is why updates are a copy, not a hand-merge: the kit lives in its own folder, and each
// project's choices live in kit.json, tools/checks.js and tools/health.js, which the kit never edits.
// Kit file: replaced by updates.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf('--' + k); return i < 0 ? null : args[i + 1]; };
const dry = args.includes('--dry-run');
const tpl = path.resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--project') || '');
const proj = path.resolve(opt('project') || process.cwd());
const json = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const newMan = json(path.join(tpl, 'kit/manifest.json'));
if (!newMan) { console.error('sync: no kit/manifest.json in "' + tpl + '". Give the template folder (attach the template repo first).'); process.exit(1); }
if (tpl === proj) { console.error('sync: the template and the project are the same folder.'); process.exit(1); }
const oldMan = json(path.join(proj, 'kit/manifest.json')) || { owned: [], version: 'none' };

const changes = [];
const rm = p => { const a = path.join(proj, p); if (fs.existsSync(a)) { changes.push('removed ' + p); if (!dry) fs.rmSync(a, { recursive: true, force: true }); } };
// True when two files or folders hold exactly the same contents, so an update can skip and not list them.
function same(a, b) {
  if (!fs.existsSync(a) || !fs.existsSync(b)) return false;
  const sa = fs.statSync(a), sb = fs.statSync(b);
  if (sa.isDirectory() !== sb.isDirectory()) return false;
  if (!sa.isDirectory()) return fs.readFileSync(a).equals(fs.readFileSync(b));
  const la = fs.readdirSync(a).sort(), lb = fs.readdirSync(b).sort();
  return la.join('/') === lb.join('/') && la.every(n => same(path.join(a, n), path.join(b, n)));
}
function copy(p) {
  const from = path.join(tpl, p), to = path.join(proj, p);
  if (!fs.existsSync(from) || same(from, to)) return;
  if (dry) { changes.push('replaced ' + p); return; }
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
  changes.push('replaced ' + p);
}
for (const p of oldMan.owned || []) if (!newMan.owned.includes(p)) rm(p);
for (const p of newMan.owned) copy(p);

const cfgFile = path.join(proj, 'kit.json');
let cfg = json(cfgFile);
if (!cfg) {
  cfg = json(path.join(tpl, 'kit.json'));
  changes.push('created kit.json: FILL IT IN for this project (template/MIGRATE.md step 3) before running setup apply');
}
// Settings a newer kit added get the template's default, so an older project never misses one.
// "onboarded" starts with the owner: an existing project's owner is not new here.
// With no owner set, the account that owns the repo on GitHub stands in.
const tplCfg = json(path.join(tpl, 'kit.json')) || {};
const remote = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: proj, encoding: 'utf8' }).stdout || '';
const owner = cfg.owner || (remote.match(/github\.com[:/]([^/]+)\//) || [])[1] || '';
for (const [k, v] of Object.entries(tplCfg)) {
  if (k.startsWith('_') || k in cfg) continue;
  cfg[k] = k === 'onboarded' && owner ? [owner] : JSON.parse(JSON.stringify(v));
  changes.push('added kit.json "' + k + '": ' + JSON.stringify(cfg[k]) + ' (new setting; change it if it does not fit)');
}
// An empty "onboarded" list (left by 1.0.4 updates) gets the owner too, or the crash course comes back.
// Logins are matched without case: a clone address may spell the owner in lower case.
if (Array.isArray(cfg.onboarded) && !cfg.onboarded.length && owner) {
  cfg.onboarded = [owner];
  changes.push('added the owner "' + owner + '" to the empty kit.json "onboarded" list');
}
// "after-tap" is the owner's own choice for one project (set only when they ask for it in words), so an update
// keeps it and says so. (Kits 1.0.9 to 1.1.0 switched it back to on-green on every update; that undid the owner's ask.)
if (cfg.goLive === 'after-tap') changes.push('kept kit.json "goLive": after-tap (this project waits for the owner\'s tap before a user-facing change merges; every other project merges by itself once Checks pass)');
// setup apply drops the template's commented deploy-key line without the deploy module; the dry run says so too.
const envFile = path.join(proj, '.env.example');
if (dry && cfg.approach && !(cfg.modules || []).includes('deploy') && fs.existsSync(envFile) && /^# DEPLOY_TOKEN=/m.test(fs.readFileSync(envFile, 'utf8'))) changes.push('would remove the unused DEPLOY_TOKEN line from .env.example (no deploy module)');
cfg.kitVersion = newMan.version;
if (!dry) fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2) + '\n');

console.log('Kit ' + (oldMan.version || 'none') + ' -> ' + newMan.version + (dry ? ' (dry run: nothing written; the real run does all of this)' : '') + '\n' + changes.join('\n'));
if (!dry && cfg.approach) {
  const r = spawnSync(process.execPath, [path.join(proj, 'kit/setup.js'), 'apply'], { cwd: proj, encoding: 'utf8' });
  console.log((r.stdout || '') + (r.stderr || ''));
}
// Labels are not created here: that would change the repo before the update merges.
// This only reads them and lists what the first session after the merge creates (its start summary says so).
if (!args.includes('--no-github')) {
  const have = spawnSync('gh', ['api', 'repos/{owner}/{repo}/labels?per_page=100', '--jq', '.[].name'], { cwd: proj, encoding: 'utf8', timeout: 10000 });
  if (have.status === 0) {
    const names = new Set(have.stdout.split('\n').map(x => x.trim().toLowerCase()).filter(Boolean));
    const missing = Object.keys(newMan.labels || {}).filter(n => !names.has(n.toLowerCase()));
    console.log(missing.length ? 'New labels, created after the merge by node kit/setup.js labels: ' + missing.join(', ') : 'Labels: all already on GitHub.');
  }
}
if (fs.existsSync(path.join(proj, 'docs/migration-tasks.md'))) console.log('MOVE NOT FINISHED: docs/migration-tasks.md is still here. Once the move is merged, run node kit/setup.js tasks to turn it into issues.');
console.log('Next: read the template CHANGELOG entries after ' + (oldMan.version || 'your old version') + ' for anything the owner must decide, then run node kit/check.js.');
