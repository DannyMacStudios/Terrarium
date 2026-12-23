// One command for all projects. Template-only: it lives in template/, which a new project never gets.
// The list of projects is template/PROJECTS.json, in the order updates go out (the first is the pilot).
//   node template/fleet.js status [--md]
//       One line per project, read from GitHub: kit version, live or not, the owner's open steps, health
//       problems, answers wanted, pull requests that have not merged, and GitHub minutes used this month.
//   node template/fleet.js update --root <folder> [--dry-run] [--only <repo name>]
//       Brings every project's kit up to this template's version in one go. <folder> holds one checkout per
//       project, named after its repo. It dry-runs every project first, then updates them one at a time,
//       pilot first, and STOPS at the first project whose checks fail (that project is put back as it was).
//       Each update is its own pull request with auto-merge on, followed by the live look and any new labels.
// A session can reach only the repos attached to it: a project it cannot reach is listed as such, never guessed.
// Guide: template/FLEET.md.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const tpl = path.join(__dirname, '..');
const args = process.argv.slice(2);
const cmd = args[0];
const opt = k => { const i = args.indexOf('--' + k); return i < 0 ? '' : String(args[i + 1] || ''); };
const flag = k => args.includes('--' + k);
const json = (s, d = null) => { try { return JSON.parse(s); } catch (e) { return d; } };
const readJSON = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const sh = (cwd, c, a, o = {}) => spawnSync(c, a, { cwd, encoding: 'utf8', timeout: 5 * 60 * 1000, maxBuffer: 20 * 1048576, ...o });
const out = r => ((r.stdout || '') + (r.stderr || '')).trim();
const gh = (cwd, ...a) => { const r = sh(cwd, 'gh', ['api', ...a], { timeout: 20000 }); return r.status === 0 ? r.stdout : null; };
const git = (cwd, ...a) => { const r = sh(cwd, 'git', a); return r.status === 0 ? r.stdout.trim() : null; };
const say = s => console.log(s);
const newest = (readJSON(path.join(tpl, 'kit/manifest.json')) || {}).version || '?';
const projects = ((readJSON(path.join(tpl, 'template/PROJECTS.json')) || {}).projects || []).filter(p => p && p.repo);
const short = repo => repo.split('/').pop();
const cmpV = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
if (!projects.length) { console.error('fleet: template/PROJECTS.json lists no projects.'); process.exit(1); }

// ------------------------------------------------------------------------------------------------
// status: everything comes from GitHub, so no checkout is needed, only a session that can reach the repo.
function statusOf(repo) {
  const R = 'repos/' + repo + '/';
  if (!json(gh(tpl, 'repos/' + repo))) return { repo, reachable: false };
  const kit = json(gh(tpl, R + 'contents/kit.json', '-H', 'Accept: application/vnd.github.raw'));
  if (!kit) return { repo, reachable: true, onKit: false };
  const issues = (json(gh(tpl, R + 'issues?state=open&per_page=100'), []) || []).filter(i => !i.pull_request);
  const has = (i, n) => i.labels.some(l => l.name === n);
  const prs = json(gh(tpl, R + 'pulls?state=open&per_page=30'), []) || [];
  const month = new Date().toISOString().slice(0, 7) + '-01';
  const runs = q => (json(gh(tpl, R + 'actions/runs?per_page=1&created=%3E%3D' + month + q), {}) || {}).total_count || 0;
  return {
    repo, reachable: true, onKit: true, kit: kit.kitVersion || '?', behind: cmpV(kit.kitVersion || '0', newest) < 0, live: !!kit.live, liveUrl: kit.liveUrl || '',
    approach: kit.approach || '?', goLive: kit.goLive || '?',
    ownerSteps: issues.filter(i => has(i, 'owner-step')).map(i => '#' + i.number + ' ' + i.title),
    health: issues.filter(i => has(i, 'health-check')).map(i => '#' + i.number),
    asks: issues.filter(i => has(i, 'needs-input')).map(i => '#' + i.number + ' ' + i.title),
    tasks: issues.filter(i => !['owner-step', 'health-check', 'parked'].some(n => has(i, n))).length,
    stuck: prs.filter(p => Date.now() - Date.parse(p.created_at) > 30 * 60000).map(p => '#' + p.number + ' ' + p.title),
    minutes: Math.max(0, runs('') - runs('&status=skipped')),
  };
}
function status() {
  const rows = projects.map(p => statusOf(p.repo));
  const ok = rows.filter(r => r.reachable && r.onKit);
  const other = r => !r.reachable ? 'NOT REACHABLE from this session (attach the repo, then run this again)' : 'not on the kit yet (template/MIGRATE.md)';
  const total = ok.reduce((n, r) => n + r.minutes, 0);
  const today = new Date().toISOString().slice(0, 10);
  if (flag('md')) {
    say('| Project | Kit | Live | Your steps | Health | Answers wanted | Unmerged pull requests | Minutes this month |\n| :-- | :-- | :-- | :-- | :-- | :-- | :-- | --: |');
    for (const r of rows) say(r.reachable && r.onKit
      ? '| ' + [short(r.repo), r.kit + (r.behind ? ' (behind)' : ''), r.live ? 'yes' : 'no', r.ownerSteps.join('<br>') || 'none', r.health.length ? 'PROBLEM ' + r.health.join(', ') : 'ok', r.asks.join('<br>') || 'none', r.stuck.join('<br>') || 'none', r.minutes].join(' | ') + ' |'
      : '| ' + short(r.repo) + ' | ' + other(r) + ' | | | | | | |');
  } else {
    say('FLEET STATUS ' + today + ' (newest kit: ' + newest + ')');
    for (const r of rows) say(r.reachable && r.onKit
      ? short(r.repo) + ': kit ' + r.kit + (r.behind ? ' (BEHIND)' : '') + ' | ' + (r.live ? 'live' : 'not live') + ' | your steps ' + r.ownerSteps.length + (r.ownerSteps.length ? ' (' + r.ownerSteps.slice(0, 3).join('; ') + (r.ownerSteps.length > 3 ? '; ...' : '') + ')' : '')
        + ' | health ' + (r.health.length ? 'PROBLEM ' + r.health.join(', ') : 'ok') + ' | answers wanted ' + r.asks.length + ' | open tasks ' + r.tasks + ' | unmerged pull requests ' + (r.stuck.length ? r.stuck.join('; ') : '0') + ' | about ' + r.minutes + ' min'
      : short(r.repo) + ': ' + other(r));
  }
  say((flag('md') ? '\n' : '') + 'TOTAL: about ' + total + ' GitHub minutes this month across ' + ok.length + ' project(s) (an estimate: one minute per workflow run that was not skipped; a long run costs more). '
    + 'Your steps waiting: ' + ok.reduce((n, r) => n + r.ownerSteps.length, 0) + '. Health problems: ' + ok.filter(r => r.health.length).length + '. Behind on the kit: ' + ok.filter(r => r.behind).length + '.'
    + (rows.some(r => !r.reachable) ? ' Not reachable: ' + rows.filter(r => !r.reachable).map(r => short(r.repo)).join(', ') + '.' : ''));
}

// ------------------------------------------------------------------------------------------------
// update: needs a checkout of each project under --root.
function changelogSince(oldV) {
  const parts = fs.readFileSync(path.join(tpl, 'CHANGELOG.md'), 'utf8').split(/^(?=## \d)/m).filter(s => /^## \d/.test(s));
  return parts.filter(s => cmpV((s.match(/^## (\d+\.\d+\.\d+)/) || [])[1] || '0', oldV) > 0).join('').trim();
}
// Why a project cannot be updated right now, or '' when it can.
function notReady(dir) {
  if (!fs.existsSync(path.join(dir, '.git'))) return 'no checkout in this folder (attach the repo with push access and clone it there)';
  const kit = readJSON(path.join(dir, 'kit.json'));
  if (!kit || !kit.approach) return 'not on the kit yet (move it first: template/MIGRATE.md)';
  if (git(dir, 'status', '--porcelain') !== '') return 'its checkout has unsaved changes';
  if (git(dir, 'fetch', 'origin', 'main', '--quiet') === null) return 'could not fetch its main';
  if (+(git(dir, 'rev-list', '--count', 'origin/main..HEAD') || 0) > 0) return 'its checkout holds commits that main lacks (finish or drop that work first)';
  if (git(dir, 'cat-file', '-e', 'origin/main:docs/migration-tasks.md') !== null) return 'its move to the kit is not finished (docs/migration-tasks.md is still on main)';
  const mainKit = json(git(dir, 'show', 'origin/main:kit.json') || '', {}) || {};
  if (cmpV(mainKit.kitVersion || '0', newest) >= 0) return 'already on kit ' + mainKit.kitVersion;
  return '';
}
function update() {
  const root = path.resolve(opt('root') || '.');
  const only = opt('only').toLowerCase();
  const list = projects.filter(p => !only || short(p.repo).toLowerCase() === only).map(p => ({ repo: p.repo, dir: path.join(root, short(p.repo)) }));
  if (!list.length) { console.error('fleet: no project named "' + opt('only') + '" in template/PROJECTS.json.'); process.exit(1); }
  // Phase 1: look at every project and dry-run the copy, before anything is written anywhere.
  const ready = [];
  for (const p of list) {
    const why = notReady(p.dir);
    if (why) { say('skip    ' + short(p.repo) + ': ' + why); continue; }
    p.branch = git(p.dir, 'rev-parse', '--abbrev-ref', 'HEAD');
    if (!p.branch || p.branch === 'main' || p.branch === 'HEAD') p.branch = 'chore/kit-' + newest;
    git(p.dir, 'checkout', '-q', '-B', p.branch, 'origin/main');
    p.old = (readJSON(path.join(p.dir, 'kit.json')) || {}).kitVersion || '0';
    const dry = sh(p.dir, process.execPath, [path.join(tpl, 'kit/sync.js'), tpl, '--project', p.dir, '--dry-run', '--no-github']);
    if (dry.status !== 0) { say('skip    ' + short(p.repo) + ': the dry run failed: ' + out(dry).split('\n').pop()); continue; }
    say('ready   ' + short(p.repo) + ': kit ' + p.old + ' -> ' + newest + ' on branch ' + p.branch + ' (' + (out(dry).split('\n').filter(l => /^(replaced|removed|added|kept|changed|would)/.test(l)).length) + ' change lines)');
    ready.push(p);
  }
  if (!ready.length) return say('\nNothing to update.');
  const oldest = ready.map(p => p.old).sort(cmpV)[0];
  say('\nWHAT CHANGED SINCE ' + oldest + ' (read once; anything that needs the owner\'s choice goes to them before the update):\n' + changelogSince(oldest));
  if (flag('dry-run')) return say('\nDry run: nothing was written. Run again without --dry-run to update ' + ready.map(p => short(p.repo)).join(', ') + '.');

  // Phase 2: one project at a time, pilot first. The first failed check stops the whole run.
  const done = [];
  for (const p of ready) {
    const name = short(p.repo);
    const sync = sh(p.dir, process.execPath, [path.join(tpl, 'kit/sync.js'), tpl, '--project', p.dir, '--no-github']);
    if (fs.existsSync(path.join(p.dir, 'package-lock.json')) && !fs.existsSync(path.join(p.dir, 'node_modules'))) sh(p.dir, 'npm', ['ci', '--ignore-scripts'], { timeout: 10 * 60 * 1000 });
    const check = sh(p.dir, process.execPath, ['kit/check.js'], { timeout: 10 * 60 * 1000 });
    if (sync.status !== 0 || check.status !== 0) {
      git(p.dir, 'reset', '-q', '--hard', 'origin/main'); git(p.dir, 'clean', '-qfd', '--', 'kit', '.claude', '.githooks', '.github', 'tools', 'docs');
      say('\nSTOPPED at ' + name + ': ' + (sync.status !== 0 ? 'the copy failed' : 'its checks did not pass with the new kit') + '. It is back as it was; nothing was pushed for it.\n' + out(sync.status !== 0 ? sync : check).split('\n').slice(-6).join('\n')
        + '\nFix the cause in the template (never in the project\'s kit folder), then run this again: projects already updated are skipped.');
      break;
    }
    git(p.dir, 'add', '-A');
    const commit = sh(p.dir, 'git', ['-c', 'user.name=Claude', '-c', 'user.email=noreply@anthropic.com', 'commit', '-q', '-m', 'Kit ' + p.old + ' -> ' + newest + '\n\nUpdated from the app template with template/fleet.js (the kit folder replaced whole; project files untouched).']);
    const push = commit.status === 0 ? sh(p.dir, 'git', ['push', '-u', 'origin', p.branch], { timeout: 10 * 60 * 1000 }) : commit;
    if (push.status !== 0) { say('\nSTOPPED at ' + name + ': ' + (commit.status !== 0 ? 'nothing to commit' : 'the push was refused') + '.\n' + out(push).split('\n').slice(-4).join('\n')); break; }
    const body = '## What changed\nKit ' + p.old + ' to ' + newest + ', copied from the app template (the kit folder replaced whole; this project\'s own files untouched).\n\n```\n' + out(sync).split('\n').filter(l => l.trim()).slice(0, 40).join('\n') + '\n```\n\n### In this kit version\n' + changelogSince(p.old) + '\n\n## How to try it\nNothing to try: behind-the-scenes. This finishes no task (see the template\'s changelog for anything to do after updating).\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)';
    const pr = json(gh(p.dir, '-X', 'POST', 'repos/{owner}/{repo}/pulls', '-f', 'title=Update the kit to ' + newest, '-f', 'head=' + p.branch, '-f', 'base=main', '-f', 'body=' + body), {}) || {};
    if (!pr.number) { say('\nSTOPPED at ' + name + ': the branch is pushed but GitHub refused the pull request. Open it by hand from branch ' + p.branch + '.'); break; }
    const auto = sh(p.dir, 'gh', ['api', '-X', 'PUT', 'repos/{owner}/{repo}/pulls/' + pr.number + '/ccr/auto_merge', '-f', 'merge_method=merge']);
    let merge = 'auto-merge on';
    if (auto.status !== 0) merge = /clean status/i.test(out(auto)) && sh(p.dir, 'gh', ['api', '-X', 'PUT', 'repos/{owner}/{repo}/pulls/' + pr.number + '/merge', '-f', 'merge_method=merge']).status === 0 ? 'merged' : 'AUTO-MERGE COULD NOT BE TURNED ON (turn it on by hand: kit/KIT.md, Shipping)';
    say('pushed  ' + name + ': pull request #' + pr.number + ' ' + (pr.html_url || '') + ' (' + merge + ')');
    done.push({ ...p, pr: pr.number });
  }
  // Phase 3: once merged, the live look and any new labels, project by project.
  for (const p of done) {
    const look = sh(p.dir, process.execPath, ['kit/live-look.js', '--pr', String(p.pr), '--wait', opt('wait') || '90'], { timeout: 4 * 60 * 1000 });
    const verdict = out(look).split('\n').pop();
    say('look    ' + short(p.repo) + ' #' + p.pr + ': ' + verdict);
    if (/is merged/.test(out(look))) say('        ' + out(sh(p.dir, process.execPath, ['kit/setup.js', 'labels'])).split('\n').pop());
  }
  say('\nUpdated ' + done.length + ' of ' + ready.length + ' project(s) to kit ' + newest + '.' + (done.length < ready.length ? ' The run stopped early: see STOPPED above.' : ''));
  process.exitCode = done.length < ready.length ? 1 : 0;
}

if (cmd === 'status') status();
else if (cmd === 'update') update();
else say(fs.readFileSync(__filename, 'utf8').split('\n').filter(l => l.startsWith('//')).slice(0, 12).join('\n'));
