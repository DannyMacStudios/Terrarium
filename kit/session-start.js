// Runs when a Claude Code session starts (.claude/settings.json) and after `npm install` ("prepare").
// 1. Switches on the push guard (.githooks/). 2. Prints a short "where are we" summary that Claude
// reads instead of opening files. Every line here is read in every session, so it stays short.
// It must never break a session: everything is wrapped, and it always exits with 0.
// Kit file: replaced by updates.
'use strict';
const fs = require('fs');
const { root, read, readJSON, exists, git, gh, config, isTemplate, modules, planTasks, appTests } = require('./lib');
process.chdir(root);

try { if (exists('.githooks') && git('rev-parse', '--git-dir') !== null) git('config', 'core.hooksPath', '.githooks'); } catch (e) {}
if (process.argv.includes('--quiet')) process.exit(0);

try {
  const cfg = config(), mods = modules(), template = isTemplate();
  const out = ['SESSION START (kit/session-start.js)'];
  const pkg = readJSON('package.json');
  out.push('Branch: ' + (git('rev-parse', '--abbrev-ref', 'HEAD') || '?') + ' | version ' + (pkg.version || '?') + ' | kit ' + (cfg.kitVersion || '?') + (template ? ' | THIS IS THE TEMPLATE REPO: you are working on the kit itself (template/README.md); run node template/test-approaches.js after kit changes' : ''));
  if (!template && !(cfg.project || {}).name) out.push('NEW PROJECT: run the kickoff (/kickoff) before any other work.');
  else if (!template) out.push('Approach: ' + (cfg.approach || '?') + ' | stack ' + (cfg.stack || 'node') + ' | modules: ' + ([...mods].join(', ') || 'none') + ' | goes live: ' + (cfg.goLive || '?') + (cfg.live ? ' (live)' : ' (not live yet)'));
  const mission = (read('docs/DECISIONS.md').match(/^- \*\*Mission:\*\*\s*(.+)$/m) || [])[1];
  if (mission && !mission.startsWith('<')) out.push('MISSION: ' + mission);

  // Rule 1: pull main first. Fast-forward when safe (clean, nothing of our own that main lacks).
  git('fetch', 'origin', '--prune', '--quiet');
  const behind = +(git('rev-list', '--count', 'HEAD..origin/main') || 0);
  const ahead = +(git('rev-list', '--count', 'origin/main..HEAD') || 0);
  if (behind && !ahead && git('status', '--porcelain') === '' && git('merge', '--ff-only', '--quiet', 'origin/main') !== null) out.push('Pulled main (' + behind + ' new commit' + (behind > 1 ? 's' : '') + ').');
  else if (behind) out.push('MAIN MOVED: main has ' + behind + ' commit(s) this copy lacks. Pull main first.');

  // A project moving to the kit keeps its old task list in a file until the move merges; only then
  // (the file is on main) does it become issues, so nothing changes before the owner's OK.
  if (git('cat-file', '-e', 'origin/main:docs/migration-tasks.md') !== null) out.push('MOVE TO THE KIT NOT FINISHED: run node kit/setup.js tasks now (it turns docs/migration-tasks.md into issues and deletes it; safe to re-run), then commit the deletion in a small pull request. Do this before any other task, a kit update included.');

  // Tasks are issues (kit/guides/tasks.md). One API call gives the whole picture.
  let appTestIssue = false;
  const raw = gh('repos/{owner}/{repo}/issues?state=open&per_page=100');
  if (raw === null) out.push('GitHub issues could not be read here (no gh or offline): open the Issues tab or ask the owner for the task.');
  else {
    const me = (gh('user', '--jq', '.login') || '').trim();
    const issues = JSON.parse(raw).filter(i => !i.pull_request);
    appTestIssue = issues.some(i => /app test/i.test(i.title));
    // The crash course is offered once per person: kit.json "onboarded" lists who did it or turned it down.
    if (me && !template && (cfg.project || {}).name && !(cfg.onboarded || []).some(l => String(l).toLowerCase() === me.toLowerCase())) out.push('NEW HERE: ' + me + ' has not been offered the crash course in this project. Offer it once (/crash-course), then add the login to kit.json "onboarded" whatever they answer.');
    const { next, free, busy, asks, health, pending, roots, has, line, why, ownerSteps } = planTasks(issues, { team: cfg.team, me, notTasks: cfg.notTasks || ['owner-step'] });
    if (health.length) out.push('HEALTH PROBLEM (offer to fix first): ' + health.map(line).join('; '));
    if (next) out.push('NEXT TASK ("Let\'s code"): ' + line(next));
    else if (!pending.length) out.push('NEXT TASK: none open. Offer a checkpoint: plan the next set with the owner (kit/guides/tasks.md).');
    else out.push('NEXT TASK: none ready. All ' + pending.length + ' open task(s) wait on: ' + roots.map(i => line(i) + ' (' + why(i) + ')').join('; ') + '. Walk the owner through clearing the first one (one pop-up), or offer a checkpoint.');
    if (next && has(next, 'small')) out.push('Batch with it (small, same kind): ' + (free.filter(i => i !== next && has(i, 'small')).slice(0, 3).map(line).join('; ') || 'none'));
    if (busy.length) out.push('IN PROGRESS in another window (skip): ' + busy.map(line).join('; '));
    if (ownerSteps.length) out.push('OWNER STEPS (the owner\'s to do; walk them through the top one when they are here): ' + ownerSteps.slice(0, 3).map(line).join('; ') + (ownerSteps.length > 3 ? '; and ' + (ownerSteps.length - 3) + ' more' : ''));
    const stale = issues.filter(i => /tools\/check-all\.js/.test(i.body || '')).map(i => '#' + i.number);
    if (stale.length) out.push('OLD FILE NAMES in ' + stale.join(', ') + ': run node kit/setup.js fix-issues (no need to ask; it swaps only the old names, though a cloud session may add its own Generated-by line).');
    if (asks.length) out.push('WAITING ON AN ANSWER (take the next unblocked task meanwhile): ' + asks.map(line).join('; '));
  }

  // A kit update can add labels; they are created only once the update is merged (on main), never before.
  if (!template && raw !== null) {
    const want = Object.keys((JSON.parse(git('show', 'origin/main:kit/manifest.json') || '{}').labels) || {});
    const have = (gh('repos/{owner}/{repo}/labels?per_page=100', '--jq', '.[].name') || '').toLowerCase().split('\n');
    const missing = want.filter(n => !have.includes(n.toLowerCase()));
    if (want.length && missing.length) out.push('LABELS MISSING (' + missing.join(', ') + '): run node kit/setup.js labels now; it creates only the missing ones.');
  }

  // A pull request that has not merged means its check failed or it waits for the owner's tap.
  const prs = gh('repos/{owner}/{repo}/pulls?state=open&per_page=20', '--jq', '.[] | "#\\(.number) \\(.title) (\\(.head.ref))"');
  if (prs) out.push('OPEN PULL REQUESTS (a failed check is fixed on its branch first): ' + prs.split('\n').join('; '));

  if (!template && exists('.github/rulesets/protect-main.json')) {
    const rs = gh('repos/{owner}/{repo}/rulesets', '--jq', '[.[] | select(.enforcement == "active") | .name] | join(",")');
    if (rs !== null && !/protect main/i.test(rs)) out.push('SETUP MISSING: no active "Protect main" ruleset, so merges do not wait for the check. Walk the owner through kit/guides/github-setup.md step 2.');
    const st = gh('repos/{owner}/{repo}', '--jq', '[.allow_auto_merge, .delete_branch_on_merge] | map(tostring) | join(",")');
    if (st && st !== 'true,true') out.push('SETUP MISSING: auto-merge or branch tidy-up is off (' + st + '). Run kit/guides/github-setup.md step 1 now without asking; if GitHub refuses, give the owner its clicks.');
  }
  // A green check that tests nothing about the app is the gap the app test closes (kit/guides/proof.md).
  if (!template && cfg.approach) {
    const t = appTests();
    if (!t.pages && !t.own && !appTestIssue) out.push('NO APP TEST: a green check here proves the repo is tidy, not that the app works. Offer to add one now (kit/guides/proof.md); if the owner says later, open an issue titled "Add the app test" and this line stops.');
  }
  if (mods.has('hardware')) {
    const sheets = exists('docs/hardware') ? fs.readdirSync('docs/hardware').filter(f => f.endsWith('.md') && f !== 'README.md').map(f => f.slice(0, -3)) : [];
    out.push(sheets.length ? 'Hardware sheets: ' + sheets.join(', ') + '. Plan models and heavy settings from these.' : 'NO HARDWARE SHEETS yet: run node kit/hardware-test.js "<name>" on each machine first (kit/guides/hardware.md).');
  }
  const last = Date.parse(cfg.lastTuneUp || '') || +(git('log', '--reverse', '--format=%ct') || '').split('\n')[0] * 1000;
  if (!template && last && Date.now() - last > 30 * 864e5) out.push('TUNE-UP DUE (libraries; last ' + (cfg.lastTuneUp || 'never') + '): offer /tune-up.');
  console.log(out.join('\n'));
} catch (e) {
  console.log('Session-start summary skipped: ' + e.message);
}
process.exit(0);
