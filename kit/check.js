// One command for every check:   node kit/check.js
// Runs the kit's shared checks, then this project's own (tools/checks.js). The last line says
// "ALL GOOD" or "NOT READY: ...", and the exit code is 0 only if everything passed.
// The push guard (.githooks/pre-push) and the PR check on GitHub both run this same file.
// Kit file: replaced by updates. Put project checks in tools/checks.js, project settings in kit.json.
'use strict';
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { root, read, readJSON, exists, config, isTemplate, modules, selfShipProblems, appTests } = require('./lib');
process.chdir(root);

const cfg = config();
const mods = modules();
const template = isTemplate();
const failed = [];
const report = (ok, name, why) => { console.log((ok ? 'ok    ' : 'FAILED') + '  ' + name); if (!ok) failed.push(why || name); };

// ---------------------------------------------------------------------------------------------
// 1. Workflow budget: what may start by itself, and how long it may run. GitHub bills whole minutes,
//    so a job without a timeout, a push trigger or a busy schedule is how free minutes get burned.
//    Anything not in this table (or in kit.json "workflowBudget", with a reason) may only run on a click.
const BUDGET = {
  'pr-check.yml':            { triggers: ['pull_request'], maxTimeout: 15, prCheck: true },
  'health-check.yml':        { triggers: ['schedule', 'workflow_dispatch'], maxTimeout: 10, crons: 1 },
  'check-and-deploy.yml':    { triggers: ['workflow_dispatch'], maxTimeout: 15 },
  'open-discussion.yml':     { triggers: ['issues', 'workflow_dispatch'], maxTimeout: 2, noActions: true, needsIf: true },
  'discussion-answered.yml': { triggers: ['discussion'], maxTimeout: 2, noActions: true, needsIf: true },
  'triage-sweep.yml':        { triggers: ['schedule', 'workflow_dispatch'], maxTimeout: 3, noActions: true, crons: 1, weekdays: true },
};
const DEFAULT_BUDGET = { triggers: ['workflow_dispatch'], maxTimeout: 15 };

function triggersOf(text) {
  const out = new Set();
  let inOn = false;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s#.*$/, '');
    if (/^\S/.test(line)) {
      inOn = /^['"]?on['"]?\s*:/.test(line);
      const inline = inOn && line.replace(/^['"]?on['"]?\s*:/, '').replace(/[[\]'"]/g, '').trim();
      if (inline) inline.split(/[\s,]+/).filter(Boolean).forEach(t => out.add(t));
      continue;
    }
    const m = inOn && (line.match(/^ {2}(\w+)\s*:/) || line.match(/^ {2}-\s*(\w+)\s*$/));
    if (m) out.add(m[1]);
  }
  return out;
}
{
  const bad = [];
  const dir = '.github/workflows';
  const files = (exists(dir) ? fs.readdirSync(path.join(root, dir)).filter(n => /\.ya?ml$/.test(n)) : []).map(f => [f, dir + '/' + f]);
  // The template also checks the module workflows it ships, under the name they will have once installed.
  const kitMan = readJSON('kit/manifest.json');
  if (template) for (const [src, dest] of Object.entries(Object.assign({}, ...[...Object.values(kitMan.modules || {}), ...Object.values(kitMan.stacks || {})].map(m => m.install || {}))))
    if (/\.ya?ml$/.test(dest)) files.push([path.basename(dest), src]);
  for (const [f, file] of files) {
    const t = read(file);
    const code = t.replace(/^\s*#.*$/gm, '');
    const own = (cfg.workflowBudget || {})[f];
    if (own && !own.reason) bad.push(file + ': its kit.json workflowBudget entry needs a "reason"');
    const b = { ...DEFAULT_BUDGET, ...(BUDGET[f] || {}), ...(own || {}) };
    for (const t2 of triggersOf(t)) if (!b.triggers.includes(t2)) bad.push(file + ': trigger "' + t2 + '" is not allowed (allowed: ' + b.triggers.join(', ') + ')');
    if (/^\s*push\s*:/m.test(code) || triggersOf(t).has('push')) bad.push(file + ': never a push trigger (it runs everything twice)');
    const jobs = (code.match(/^ {4}runs-on:/gm) || []).length;
    const limits = [...code.matchAll(/^ {4}timeout-minutes:\s*(\d+)/gm)].map(m => +m[1]);
    if (limits.length < jobs) bad.push(file + ': every job needs timeout-minutes (a hung job bills up to 360 minutes)');
    if (limits.some(n => n > b.maxTimeout)) bad.push(file + ': timeout-minutes over ' + b.maxTimeout);
    if (/^ {4}runs-on:(?!\s*ubuntu-latest\s*$)/m.test(code)) bad.push(file + ': run on ubuntu-latest (Windows and Mac minutes cost 2x and 10x)');
    const crons = (code.match(/^\s*-\s*cron:/gm) || []).length;
    if (crons > (b.crons || 0)) bad.push(file + ': ' + crons + ' schedule line(s); the budget allows ' + (b.crons || 0));
    if (b.weekdays && !/cron:\s*'\d+ \d+ \* \* 1-5'/.test(code)) bad.push(file + ': once a day, weekdays only');
    if (b.noActions && /^\s*-?\s*uses:/m.test(code)) bad.push(file + ': no actions (checkout and setup cost minutes); use the gh tool on the runner');
    if (b.needsIf && !/^ {4}if:\s*\S/m.test(code)) bad.push(file + ': the job needs an if: so other events are skipped (skipped jobs cost nothing)');
    if (b.prCheck) {
      if (!/^\s*cancel-in-progress:\s*true\s*$/m.test(code)) bad.push(file + ': a newer push must cancel the older run');
      if (!/^ {4}if:.*draft\s*==\s*false/m.test(code)) bad.push(file + ': skip draft pull requests');
    }
    if (triggersOf(t).size && [...triggersOf(t)].some(x => x !== 'workflow_dispatch') && /playwright|screenshots/i.test(code)) bad.push(file + ': no browsers or screenshots in a workflow that starts by itself (4x the cost)');
  }
  report(!bad.length, 'Workflows stay inside their minutes budget', 'workflow budget: ' + bad.join('; '));
  const sec = exists('kit/lint-workflows.js') ? require('./lint-workflows').lint() : [];
  report(!sec.length, 'Workflow security rules (least-privilege tokens, no script injection, pinned third-party actions)', 'workflow security: ' + sec.join('; '));
}

// ---------------------------------------------------------------------------------------------
// 2. Secrets and size: no private files, no pasted keys, no huge files in Git.
const tracked = (spawnSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).stdout || '').split('\n').filter(Boolean);
{
  const lines = read('.gitignore').split('\n');
  const start = lines.findIndex(l => /^#\s*Secrets/i.test(l));
  const block = [], allow = [];
  for (const l of start < 0 ? [] : lines.slice(start + 1)) {
    const t = l.trim();
    if (!t) break;
    if (t.startsWith('!')) allow.push(t.slice(1)); else if (!t.startsWith('#')) block.push(t);
  }
  const toRe = p => new RegExp('(^|/)' + p.replace(/\/$/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]') + '($|/)');
  const no = [...new Set(['.env', 'credentials.json', ...block])].map(toRe), yes = allow.map(toRe);
  const leaked = tracked.filter(f => no.some(r => r.test(f)) && !yes.some(r => r.test(f)));
  report(!leaked.length, 'No private files are tracked by Git', 'private files tracked: ' + leaked.join(', '));

  const keys = [
    ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/], ['AWS key', /AKIA[0-9A-Z]{16}/],
    ['GitHub token', /\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})/], ['AI service key', /\bsk-[A-Za-z0-9_-]{24,}/],
    ['Google API key', /\bAIza[0-9A-Za-z_-]{35}/], ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/], ['service-account file', /"private_key"\s*:\s*"-----/],
  ];
  const hits = [], big = [];
  for (const f of tracked) {
    let buf; try { buf = fs.readFileSync(path.join(root, f)); } catch (e) { continue; }
    if (buf.length > 5 * 1048576) big.push(f);
    if (buf.length > 1048576 || buf.includes(0)) continue;
    buf.toString('utf8').split('\n').forEach((line, i) => {
      if (line.includes('secret-scan: ignore')) return;
      for (const [what, re] of keys) if (re.test(line)) hits.push(f + ' line ' + (i + 1) + ' may hold a ' + what);
    });
  }
  report(!hits.length, 'No passwords or keys written into tracked files', 'possible secrets: ' + hits.join('; ') + '. If real: revoke it now, then remove it (add "secret-scan: ignore" to a line only for a fake example)');
  report(!big.length, 'No tracked file is over 5 MB', 'files too big for Git (use a file host): ' + big.join(', '));
}

// ---------------------------------------------------------------------------------------------
// 3. Libraries: exact versions locked, and licences that fit the project's use (kit.json "use").
{
  const p = [];
  const pkg = readJSON('package.json', null);
  if (pkg && Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).length && !tracked.includes('package-lock.json')) p.push('package.json lists libraries but package-lock.json is not committed');
  if (exists('requirements.txt')) {
    const loose = read('requirements.txt').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(l => l && !l.startsWith('-') && !/==/.test(l));
    if (loose.length) p.push('requirements.txt versions not pinned with ==: ' + loose.join(', '));
  }
  const lock = readJSON('package-lock.json', {});
  const blocked = /\b(A?GPL|SSPL|EUPL|OSL|CC-BY-SA|CC-BY-NC)/i;
  const ok = new Set(cfg.licenceExceptions || []);
  const bad = Object.entries(lock.packages || {}).filter(([k, v]) => k && blocked.test(String(v.license || '')) && !/\bLGPL/i.test(String(v.license)))
    .map(([k, v]) => k.replace(/^.*node_modules\//, '') + ' (' + v.license + ')').filter(n => !ok.has(n.split(' ')[0]));
  if (bad.length && cfg.use === 'personal') console.log('note    Copyleft or non-commercial libraries (fine for a personal project; keep their credit): ' + bad.join(', '));
  else if (bad.length) p.push('licences that could stop you selling it (use is "' + (cfg.use || 'not set') + '"): ' + bad.join(', '));
  report(!p.length, 'Library versions are locked, with licences that fit the project', p.join('; '));
}

// ---------------------------------------------------------------------------------------------
// 4. Versions and unreleased changes (changes/*.md, folded in by "release").
{
  const p = [];
  const pkg = readJSON('package.json', null);
  const top = (read('CHANGELOG.md').match(/^##\s+\[?v?(\d+\.\d+\.\d+)/m) || [])[1];
  if (pkg && top && pkg.version !== top) p.push('CHANGELOG.md says ' + top + ' but package.json says ' + pkg.version);
  const lock = readJSON('package-lock.json', null);
  if (pkg && lock && [lock.version, ((lock.packages || {})[''] || {}).version].filter(Boolean).some(v => v !== pkg.version)) p.push('package-lock.json version differs from package.json (run npm install)');
  for (const f of exists('changes') ? fs.readdirSync(path.join(root, 'changes')).filter(n => n.endsWith('.md') && n !== 'README.md') : []) {
    const lines = read('changes/' + f).split('\n').filter(l => l.trim());
    if (!lines.length || lines.some(l => !/^- \S/.test(l))) p.push('changes/' + f + ' must hold only lines starting with "- "');
  }
  report(!p.length, 'Version numbers agree, unreleased changes are well formed', p.join('; '));
}

// ---------------------------------------------------------------------------------------------
// 5. The kit is whole and lean: every file the manifest promises is present, nothing a switched-off
//    module needs is left behind, and what every session reads stays small (tokens cost money and focus).
{
  const p = [];
  const man = readJSON('kit/manifest.json', {});
  for (const o of man.owned || []) if (!exists(o.replace(/\/$/, ''))) p.push('missing kit path ' + o + ' (run node kit/sync.js <template folder>)');
  const stack = (man.stacks || {})[cfg.stack || 'node'];
  if (!stack) p.push('kit.json stack "' + cfg.stack + '" is not node or python');
  const installs = { ...(stack || {}).install };
  for (const [name, m] of Object.entries(man.modules || {})) {
    if (mods.has(name)) Object.assign(installs, m.install);
    else if (!template) for (const d of Object.values(m.install)) if (exists(d)) p.push(d + ' belongs to the "' + name + '" module, which is off in kit.json (node kit/setup.js apply removes it)');
  }
  for (const [src, dest] of Object.entries(installs)) {
    if (!exists(dest)) p.push('missing ' + dest + ' (node kit/setup.js apply)');
    else if (read(src) && read(src) !== read(dest)) p.push(dest + ' was edited by hand; kit-installed files are replaced on update, so change kit settings instead (or run node kit/setup.js apply)');
  }
  if (template) {
    const srcs = [...Object.values(man.stacks || {}).flatMap(s => Object.keys(s.install)), ...Object.values(man.modules || {}).flatMap(m => [...Object.keys(m.install), ...Object.keys(m.seed || {})])];
    for (const f of srcs) if (!exists(f)) p.push('the manifest names ' + f + ' but it does not exist');
    if (!/^## 1\.0\.0|^## \d/m.test(read('CHANGELOG.md'))) p.push('CHANGELOG.md has no version heading');
  } else if (exists('template')) p.push('the template/ folder is still here (node kit/setup.js init removes it)');
  const always = ['CLAUDE.md', 'kit/KIT.md', 'RULES.md'].reduce((n, f) => n + read(f).length, 0);
  if (always > 9000) p.push('CLAUDE.md + kit/KIT.md + RULES.md are ' + always + ' characters; keep them under 9,000 (every session reads them)');
  const standing = (read('docs/DECISIONS.md').match(/## Standing decisions\n([\s\S]*?)(?=\n## |$)/) || ['', ''])[1];
  if (standing.length > 4000) p.push('the Standing decisions list is ' + standing.length + ' characters; keep it under 4,000 (one line each, details go in the log)');
  try { JSON.parse(read('.claude/settings.json')); } catch (e) { p.push('.claude/settings.json is not valid JSON, so hooks silently stop'); }
  report(!p.length, 'Kit files are whole, nothing unused, session reading stays small', 'kit: ' + p.join('; '));
}

// ---------------------------------------------------------------------------------------------
// 6. Module checks.
if (mods.has('hardware') && exists('docs/hardware')) {
  const bad = fs.readdirSync(path.join(root, 'docs/hardware')).filter(f => f.endsWith('.md') && f !== 'README.md').filter(f => {
    const m = read('docs/hardware/' + f).match(/```json\n([\s\S]*?)\n```/);
    try { return !m || JSON.parse(m[1]).schema !== 1; } catch (e) { return true; }
  });
  report(!bad.length, 'Hardware spec sheets are readable', 'broken hardware sheets: ' + bad.join(', ') + ' (run node kit/hardware-test.js again on that machine)');
}
if (mods.has('selfship')) {
  // On GitHub the pull request's title and base come from the event file; on a laptop the branch is compared with main
  // (no title there, so the folder rule bites on GitHub, where the merge waits for it).
  const s = cfg.selfShip || {};
  let title = '', base = '';
  try { const ev = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request || {}; title = ev.title || ''; base = (ev.base || {}).sha || ''; } catch (e) { /* not on GitHub */ }
  const git = (...a) => spawnSync('git', a, { cwd: root, encoding: 'utf8' });
  if (base) git('fetch', '--quiet', '--depth=1', 'origin', base);
  const d = base ? git('diff', '--name-only', base, 'HEAD') : git('diff', '--name-only', 'origin/main...HEAD');
  const changed = (d.status === 0 ? d.stdout : '').split('\n').filter(Boolean);
  const p = selfShipProblems({ title, changed, selfShip: s });
  if (base && d.status !== 0) p.push('could not compare this pull request with its base');
  if (!s.label) p.push('kit.json "selfShip" needs a label');
  if (!exists(s.writer || 'docs/SELF-SHIP-WRITER.md')) p.push('the writer\'s instructions (' + (s.writer || 'docs/SELF-SHIP-WRITER.md') + ') are missing');
  report(!p.length, 'Self-shipping changes stay in their folder', 'self-ship: ' + p.join('; '));
}
for (const f of ['kit/health-check.js', 'kit/hardware-test.js', 'kit/smoke.js', 'kit/live-look.js', 'tools/health.js', 'tools/smoke.js', 'tools/deploy.js', 'tools/open-request.js']) {
  if (!exists(f)) continue;
  const r = spawnSync(process.execPath, ['--check', f], { cwd: root, encoding: 'utf8' });
  report(r.status === 0, f + ' has no typos', f + ': ' + (r.stderr || '').trim().split('\n').slice(-3).join(' '));
}

// ---------------------------------------------------------------------------------------------
// 7. Does the app work? The pages in tools/smoke.js (kit/guides/proof.md), then this project's own checks
//    (tools/checks.js). Everything above only proves the repo is tidy and safe.
const tests = appTests();
if (tests.pages) {
  const r = spawnSync(process.execPath, ['kit/smoke.js'], { cwd: root, encoding: 'utf8', timeout: 120000 });
  report(r.status === 0, 'The app\'s main pages open and show what they should (tools/smoke.js)', 'app test: ' + ((r.stdout || '') + (r.stderr || '')).split('\n').filter(l => /^FAILED/.test(l)).map(l => l.replace(/^FAILED\s+/, '')).join('; '));
} else if (!template && !tests.own && cfg.approach) console.log('note    No app test yet: nothing here proves the app itself works. Add pages to tools/smoke.js or a test to tools/checks.js (kit/guides/proof.md).');
let own = [];
try { own = exists('tools/checks.js') ? require(path.join(root, 'tools/checks.js')) : []; } catch (e) { report(false, 'tools/checks.js loads', 'tools/checks.js: ' + e.message); }
for (const [name, cmd, args] of own) {
  const r = cmd === 'node' ? spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' })
    : spawnSync(cmd, args, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' });
  const ok = r.status === 0;
  report(ok, name, name);
  if (!ok) console.log(((r.stdout || '') + (r.stderr || '') || String(r.error)).trim().split('\n').slice(-15).map(l => '        ' + l).join('\n'));
}

console.log('\n' + (failed.length ? 'NOT READY: ' + failed.join('; ') : 'ALL GOOD.'));
process.exitCode = failed.length ? 1 : 0;
