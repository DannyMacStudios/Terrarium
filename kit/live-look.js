// The live look: after a pull request merges, find out whether the change really went live and works.
// Merging publishes, so this is the look nobody else takes (kit/guides/proof.md).
//   node kit/live-look.js --pr <number>      waits for the merge, then looks (the usual way)
//   node kit/live-look.js [--sha <commit>]   looks at a commit already on main (default: the newest)
//   --wait <seconds>                         how long to wait in all (default 100; safe to run again)
// It reads two things, and costs no GitHub minutes:
//   1. the host's own word on GitHub for that commit (hosts like Vercel and Cloudflare Pages report each publish);
//   2. the live address (kit.json "liveUrl") and the pages in tools/smoke.js, if this computer may open it.
// The last line is the verdict: LIVE LOOK: OK | PROBLEM | COULD NOT CHECK | NOTHING LIVE YET | NOT NEEDED,
// or NOT MERGED YET. It exits 1 only on PROBLEM. Kit file: replaced by updates.
'use strict';
const path = require('path');
const { root, exists, gh, git, config, modules, httpGet, pageProblem } = require('./lib');
process.chdir(root);

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf('--' + k); return i < 0 ? '' : String(args[i + 1] || ''); };
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const api = p => { try { return JSON.parse(gh(p)); } catch (e) { return null; } };
const R = 'repos/{owner}/{repo}/';
const deadline = Date.now() + (+opt('wait') || 100) * 1000;
const step = +process.env.LIVE_LOOK_STEP_MS || 8000;
const left = () => deadline - Date.now();
const done = (verdict, lines = [], code = 0) => { console.log([...lines, verdict].join('\n')); process.exit(code); };

// What the host says about one commit: its publishes, plus any check or status that is not ours.
function hostWord(sha) {
  const out = [];
  for (const d of api(R + 'deployments?sha=' + sha + '&per_page=20') || []) {
    const s = (api(R + 'deployments/' + d.id + '/statuses?per_page=5') || [])[0] || {};
    const state = s.state === 'success' ? 'ok' : ['failure', 'error'].includes(s.state) ? 'bad' : s.state === 'inactive' ? 'skip' : 'wait';
    if (state !== 'skip') out.push({ who: 'publish to ' + (d.environment || 'the host'), state, said: s.state || 'no word yet', url: s.environment_url || '' });
  }
  for (const c of ((api(R + 'commits/' + sha + '/check-runs?per_page=50') || {}).check_runs || []).filter(c => ((c.app || {}).slug || '') !== 'github-actions')) {
    const state = c.status !== 'completed' ? 'wait' : ['success', 'neutral', 'skipped'].includes(c.conclusion) ? 'ok' : 'bad';
    out.push({ who: c.name, state, said: c.conclusion || c.status, url: '' });
  }
  for (const s of (api(R + 'commits/' + sha + '/status') || {}).statuses || []) {
    out.push({ who: s.context, state: s.state === 'success' ? 'ok' : s.state === 'pending' ? 'wait' : 'bad', said: s.state, url: '' });
  }
  return out;
}

(async () => {
  const cfg = config();
  const pr = opt('pr');
  let sha = opt('sha');
  const lines = [];

  if (pr) {
    for (;;) {
      const p = api(R + 'pulls/' + pr);
      if (!p) done('LIVE LOOK: COULD NOT CHECK. GitHub could not be read from here (no gh or offline).');
      if (p.merged) { sha = p.merge_commit_sha; lines.push('Pull request #' + pr + ' is merged.'); break; }
      if (p.state === 'closed') done('NOT MERGED: pull request #' + pr + ' was closed without merging.', [], 2);
      if (left() < step) done('NOT MERGED YET: pull request #' + pr + ' is still open. Its check may be running or have failed, or auto-merge is off (kit/KIT.md, Shipping). Fix that first, then run this again.', [], 2);
      sleep(step);
    }
  }
  if (!sha) { git('fetch', 'origin', 'main', '--quiet'); sha = git('rev-parse', 'origin/main') || ''; }
  if (!sha) done('LIVE LOOK: COULD NOT CHECK. No commit to look at (give --pr or --sha).');
  if (modules().has('deploy')) done('LIVE LOOK: NOT NEEDED. Merging publishes nothing in this project: the owner publishes by click (kit/guides/deploy.md).', lines);

  // 1. The host's word. A live project waits a little for the first word to appear, then for a final one.
  const expectsWord = cfg.live || cfg.liveUrl;
  const firstBy = Date.now() + Math.min(45000, Math.max(0, left() - step));
  let word = hostWord(sha);
  while (expectsWord && left() > step && !word.some(w => w.state === 'bad') && (word.some(w => w.state === 'wait') || (!word.length && Date.now() < firstBy))) { sleep(step); word = hostWord(sha); }
  for (const w of word) lines.push((w.state === 'ok' ? 'ok    ' : w.state === 'bad' ? 'FAILED' : 'wait  ') + '  ' + w.who + ': ' + w.said + (w.url ? ' (' + w.url + ')' : ''));

  // 2. The live address itself, when this computer may open it.
  const pages = [];
  if (cfg.liveUrl) {
    const base = String(cfg.liveUrl).replace(/\/+$/, '');
    let listed = [];
    try { listed = exists('tools/smoke.js') ? (require(path.join(root, 'tools/smoke.js')).pages || []) : []; } catch (e) {}
    for (const p of listed.length ? listed : [{ name: 'The live address opens', path: '/' }]) {
      const res = await httpGet(base + (p.path || '/'));
      const problem = pageProblem(p, res);
      pages.push({ name: p.name || p.path || '/', state: res.unreachable ? 'blocked' : problem ? 'bad' : 'ok', problem });
      lines.push((res.unreachable ? 'skip  ' : problem ? 'FAILED' : 'ok    ') + '  ' + (p.name || p.path || '/') + (problem ? ': ' + problem : ' (live)'));
      if (res.unreachable) break;
    }
  }

  const badWord = word.filter(w => w.state === 'bad'), badPages = pages.filter(p => p.state === 'bad');
  if (badWord.length || badPages.length) {
    const parents = ((api(R + 'commits/' + sha) || {}).parents || []).length;
    done('LIVE LOOK: PROBLEM. ' + [...badWord.map(w => w.who + ' said ' + w.said), ...badPages.map(p => p.name + ' ' + p.problem)].join('; ').slice(0, 600)
      + '\nUNDO IT NOW (kit/guides/proof.md, Undo): on your branch restarted from main, run   git revert --no-edit ' + (parents > 1 ? '-m 1 ' : '') + sha
      + '   then check, push, open the pull request "Undo #' + (pr || sha.slice(0, 7)) + '" and tell the owner in one plain sentence.', lines, 1);
  }
  const okWord = word.some(w => w.state === 'ok'), okPages = pages.some(p => p.state === 'ok');
  const blocked = pages.some(p => p.state === 'blocked');
  if (okWord || okPages) done('LIVE LOOK: OK. ' + [okWord && 'the host says it published', okPages && 'the live pages show what they should', blocked && 'this session may not open the live address itself (kit/guides/proof.md, One-time setup)', word.some(w => w.state === 'wait') && 'one host report was still running when the wait ended'].filter(Boolean).join('; ') + '.', lines);
  if (!expectsWord) done('LIVE LOOK: NOTHING LIVE YET. kit.json says this project is not live, and no host reported on the commit.', lines);
  const why = [];
  if (word.some(w => w.state === 'wait')) why.push('the host had not finished when the wait ended (run this again)');
  else if (!word.length) why.push('the host reports nothing to GitHub for this commit');
  if (!cfg.liveUrl) why.push('kit.json has no "liveUrl" to open');
  else if (blocked) why.push('this session is not allowed to open ' + cfg.liveUrl + ' (the owner can allow that address in the cloud environment\'s network settings)');
  done('LIVE LOOK: COULD NOT CHECK. ' + why.join('; ') + '. Say so in the hand-off, and see kit/guides/proof.md, One-time setup.', lines);
})();
