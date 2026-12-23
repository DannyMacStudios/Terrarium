// Copies a building block from the template into a project (template/blocks/README.md).
//   node <template>/template/blocks/add.js list
//   node <template>/template/blocks/add.js <block> [--project <folder>] [--dry-run]     (default project: this folder)
// It never overwrites a file the project already has, adds the block's setting names to .env.example and its test
// to tools/checks.js, notes the block in kit.json, and prints the wiring left to do and the owner's steps.
'use strict';
const fs = require('fs');
const path = require('path');

const here = __dirname;
const args = process.argv.slice(2);
const name = args[0];
const dry = args.includes('--dry-run');
const proj = path.resolve(args.includes('--project') ? args[args.indexOf('--project') + 1] || '' : process.cwd());
const json = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const blocks = fs.readdirSync(here).filter(d => fs.existsSync(path.join(here, d, 'block.json')));
const say = s => console.log(s);

if (!name || name === 'list') {
  for (const b of blocks) { const m = json(path.join(here, b, 'block.json')); say(b + ': ' + m.about + ' Proven in ' + m.provenIn + '. Fits: ' + m.fits + '.'); }
  process.exit(0);
}
const man = blocks.includes(name) ? json(path.join(here, name, 'block.json')) : null;
if (!man) { console.error('add: no block "' + name + '". Blocks: ' + blocks.join(', ')); process.exit(1); }
if (path.resolve(here, '..', '..') === proj) { console.error('add: this is the template itself. Give the project with --project <folder>, or run this from the project folder.'); process.exit(1); }
if (!fs.existsSync(path.join(proj, 'kit.json'))) { console.error('add: "' + proj + '" has no kit.json, so it is not a project on the kit.'); process.exit(1); }

const done = [];
for (const [src, dest] of Object.entries(man.files)) {
  const from = path.join(here, name, src), to = path.join(proj, dest);
  if (fs.existsSync(to)) { done.push((fs.readFileSync(to).equals(fs.readFileSync(from)) ? 'already there: ' : 'KEPT YOURS (not overwritten; compare it with the block\'s copy by hand): ') + dest); continue; }
  if (!dry) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); }
  done.push('added ' + dest);
}
// Setting names (never values) go in .env.example.
const envFile = path.join(proj, '.env.example');
const env = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
const missing = Object.entries(man.env || {}).filter(([k]) => !new RegExp('^#?\\s*' + k + '=', 'm').test(env));
if (missing.length) {
  if (!dry) fs.writeFileSync(envFile, env.replace(/\n*$/, '\n') + '\n# From the ' + name + ' building block\n' + missing.map(([k, why]) => k + '=        # ' + why).join('\n') + '\n');
  done.push('added to .env.example (names only): ' + missing.map(([k]) => k).join(', '));
}
// The block's test joins the project's own checks.
const checksFile = path.join(proj, 'tools/checks.js');
const line = '  ' + JSON.stringify(man.check).replace(/"/g, "'").replace(/','/g, "', '").replace(/',\[/, "', [") + ',';
let manual = '';
if (man.check) {
  const checks = fs.existsSync(checksFile) ? fs.readFileSync(checksFile, 'utf8') : '';
  if (checks.includes(man.check[2][0])) done.push('already in tools/checks.js: ' + man.check[2][0]);
  else if (/\n\];\s*$/.test(checks)) { if (!dry) fs.writeFileSync(checksFile, checks.replace(/\n\];\s*$/, '\n' + line + '\n];\n')); done.push('added its test to tools/checks.js'); }
  else manual = 'Add this line to the list in tools/checks.js by hand:\n' + line;
}
const cfg = json(path.join(proj, 'kit.json'));
if ((cfg.blocks || {})[name] !== man.version) {
  cfg.blocks = { ...(cfg.blocks || {}), [name]: man.version };
  if (!dry) fs.writeFileSync(path.join(proj, 'kit.json'), JSON.stringify(cfg, null, 2) + '\n');
  done.push('noted in kit.json "blocks": ' + name + ' version ' + man.version);
}

say('Building block "' + name + '" (' + man.about + ')' + (dry ? ' DRY RUN: nothing written' : '') + '\n' + done.join('\n'));
if (manual) say('\n' + manual);
say('\nWIRING LEFT TO DO (part of this task):\n' + (man.wire || []).map((w, i) => (i + 1) + '. ' + w).join('\n'));
say('\nTHE OWNER\'S STEPS (open one owner-step issue each, written for the phone: kit/guides/tasks.md):\n' + (man.ownerSteps || []).map((w, i) => (i + 1) + '. ' + w).join('\n'));
say('\nThen run node kit/check.js. The files now belong to this project: change them freely, and keep the block\'s test passing.');
