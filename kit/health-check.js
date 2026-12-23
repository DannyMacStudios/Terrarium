// Daily health check engine: tests that what this project depends on still works (the live site,
// logins, outside services, errors users hit). GitHub runs it each morning once the project is live
// (.github/workflows/health-check.yml); you can run it yourself:  node kit/health-check.js
// The list of checks belongs to the project: tools/health.js (examples and types are explained there).
// Three rules keep it from crying wolf (owner's decision, 1.0):
//   - a check whose secret or setting is not filled in yet is "waiting for setup", never a failure;
//   - a problem is only reported when the SAME check also failed on the previous run (HEALTH_PREV);
//     the exception is a check marked `alert: 'now'` (the live site itself): it is tried three times in the
//     same run and, if it still fails, reported that morning, because a site that is down cannot wait a day;
//   - the error log counts as a problem only above its `max` (default 3 a day), never counting test entries.
// Kit file: replaced by updates.
const checks = require('../tools/health.js');

// On GitHub the workflow hands over the repository's secrets as one JSON value; locally, use .env values.
try { for (const [k, v] of Object.entries(JSON.parse(process.env.HEALTH_SECRETS || '{}'))) if (k !== 'github_token' && !process.env[k]) process.env[k] = v; } catch (e) {}
delete process.env.HEALTH_SECRETS;

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
process.chdir(path.join(__dirname, '..'));

// Never let a secret value reach the screen or the report (the report becomes a GitHub issue, which
// GitHub does NOT mask). Hide the value of every setting the checks use, and of any setting whose name
// sounds secret, with ***.
const usedNames = checks.flatMap(c => [c.env, ...JSON.stringify(c).match(/\$\{\w+\}/g) || []]).filter(Boolean).map(n => n.replace(/^\$\{|\}$/g, ''));
const secretValues = Object.entries(process.env)
  .filter(([k, v]) => v && v.length >= 6 && (usedNames.includes(k) || /TOKEN|KEY|SECRET|PASS|PRIVATE|CREDENTIAL/i.test(k)))
  .map(([, v]) => v).sort((a, b) => b.length - a.length);
const scrub = s => secretValues.reduce((t, v) => t.split(v).join('***'), String(s));
const fill = s => String(s).replace(/\$\{(\w+)\}/g, (_, k) => process.env[k] || '');
const missing = s => (String(s).match(/\$\{(\w+)\}/g) || []).map(m => m.slice(2, -1)).filter(k => !process.env[k]);

async function run(c) {
  if (c.type === 'command') {
    const r = spawnSync(c.cmd, c.args || [], { encoding: 'utf8', timeout: 5 * 60 * 1000, shell: process.platform === 'win32' });
    if (r.status === 0) return null;
    return 'Command failed. Last lines:\n' + ((r.stdout || '') + (r.stderr || '') || String(r.error)).trim().split('\n').slice(-8).join('\n');
  }
  if (c.type === 'env') return process.env[c.env] ? null : { wait: 'The setting ' + c.env + ' is not filled in yet.' };
  if (c.type === 'url' || c.type === 'errors') {
    const gaps = [c.url, ...Object.values(c.headers || {})].flatMap(missing);
    if (gaps.length) return { wait: 'Waiting for the secret(s) ' + gaps.join(', ') + ' (add them in GitHub and pass them in the workflow).' };
    const headers = Object.fromEntries(Object.entries(c.headers || {}).map(([k, v]) => [k, fill(v)]));
    try {
      const res = await fetch(fill(c.url), { headers, signal: AbortSignal.timeout(20000), redirect: 'follow' });
      if (res.status !== 200) return 'Answered ' + res.status + ' ' + res.statusText + ' instead of 200 OK.';
      if (c.type === 'errors') {
        // Expects JSON like {"errors":[{"time":"…","version":"1.4.0","where":"save button","message":"…"}]}
        const list = ((await res.json().catch(() => ({}))).errors) || [];
        // Test entries (the owner's "test error" button; `ignore` names other text) never count toward `max`.
        // tests: 'note' (default) shows them in the run's log, proving the log works without an alarm;
        // tests: 'alert' reports them at once, so the button proves the alarm reaches the owner's phone.
        const isTest = e => new RegExp(c.ignore || 'test error', 'i').test(String(e.where || '') + ' ' + String(e.message || ''));
        const tests = list.filter(isTest);
        const real = list.filter(e => !isTest(e));
        if (tests.length && c.tests === 'alert') return { now: tests.length + ' test error(s) reached the log, so the error log and this alarm both work. Nothing is broken.' };
        if (tests.length) console.log('note    ' + c.name + ': ' + tests.length + ' test error(s) reached the log (not counted; the error log works)');
        list.length = 0; list.push(...real);
        if (list.length <= (c.max === undefined ? 3 : c.max)) return null;
        return list.length + ' error(s) reported. Latest:\n' + list.slice(-5)
          .map(e => [e.time, e.version && 'v' + e.version, e.where, e.message].filter(Boolean).join(' | ').slice(0, 300)).join('\n');
      }
      if (c.expect) {
        // `expect` may be one text or a list; passing on any of them is enough.
        const want = [].concat(c.expect), body = await res.text();
        if (!want.some(w => body.includes(w))) {
          // Show the start of the reply (these pages carry no secrets) so a failure explains itself.
          return 'The page opened but did not contain ' + want.map(w => '"' + w + '"').join(' or ') + '. It said: ' + body.replace(/\s+/g, ' ').slice(0, 160);
        }
      }
      return null;
    } catch (e) { return 'Could not connect: ' + (e.cause && e.cause.code || e.name || e.message) + '.'; }
  }
  return 'Unknown check type "' + c.type + '" (use command, url, env or errors).';
}

(async () => {
  // HEALTH_PREV: a file listing the checks that failed on the previous run (the workflow fetches it).
  let prev = [];
  try { prev = JSON.parse(fs.readFileSync(process.env.HEALTH_PREV || 'health-prev.json', 'utf8')).failed || []; } catch (e) {}
  const failures = [], waiting = [], firstTime = [];
  const pause = +process.env.HEALTH_RETRY_MS || 15000;
  for (const c of checks) {
    let r = await run(c);
    // alert: 'now' checks get two more tries a few seconds apart, so a one-second blip never rings the alarm.
    for (let i = 0; i < 2 && r && typeof r === 'string' && c.alert === 'now'; i++) { await new Promise(res => setTimeout(res, pause)); r = await run(c); }
    if (r && r.wait) { waiting.push(c.name); console.log('wait    ' + c.name + ': ' + r.wait); continue; }
    if (r && r.now) { console.log('TEST    ' + c.name); failures.push({ c, problem: r.now, test: true }); continue; }
    console.log((r ? 'FAILED' : 'ok    ') + '  ' + c.name);
    if (!r) continue;
    (prev.includes(c.name) || c.alert === 'now' ? failures : firstTime).push({ c, problem: scrub(r), now: c.alert === 'now' && !prev.includes(c.name) });
  }
  // Printed into the run's log, where tomorrow's run reads it back (no storage or extra actions needed).
  const state = JSON.stringify({ failed: [...failures, ...firstTime].filter(f => !f.test).map(f => f.c.name) });
  console.log('HEALTH-STATE: ' + state);
  if (process.env.HEALTH_STATE) fs.writeFileSync(process.env.HEALTH_STATE, state);
  if (firstTime.length) console.log('\nFailed once (reported only if it fails again next run): ' + firstTime.map(f => f.c.name).join(', '));
  if (waiting.length) console.log('Waiting for setup (not a problem): ' + waiting.join(', '));
  if (!failures.length) { console.log('\nNOTHING TO REPORT.'); return; }

  const today = new Date().toISOString().slice(0, 10);
  const runUrl = process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : '(run locally)';
  const report = [
    failures.every(f => f.test) ? `**Test alarm received (${today}): the error log and this alert work. Nothing is broken.**` : `**${failures.length} health check${failures.length > 1 ? 's' : ''} failed (${today}): ${failures.some(f => f.now) ? 'checks marked "now" failed three tries this morning; any other failed two runs in a row' : 'two runs in a row'}.**`, '',
    ...failures.map(f => `- **${f.c.name}${f.now ? ' (down now)' : ''}:** ${f.c.hint || ''}\n  \`\`\`\n  ${f.problem.split('\n').join('\n  ')}\n  \`\`\``), '',
    waiting.length ? `Waiting for setup, not a problem: ${waiting.join(', ')}.\n` : '',
    `Run details: ${runUrl}`, '',
    'To fix it, open a Claude Code session on this repo and paste:', '',
    '```text',
    'Read the newest open GitHub issue labelled health-check. For each failed check, find the cause and',
    'tell me in one plain sentence what broke and whether only I can fix it (an expired login, a billing',
    'problem). If only I can, walk me through it one step at a time. Otherwise fix it on a branch, run',
    'node kit/check.js, and open the pull request. The issue closes itself once the check passes again.',
    '```',
  ].join('\n');
  console.log('\n' + report);
  if (process.env.HEALTH_REPORT) fs.writeFileSync(process.env.HEALTH_REPORT, report);
  process.exitCode = 1;
})();
