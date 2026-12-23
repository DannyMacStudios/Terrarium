// Small helpers shared by the kit scripts. Kit file: replaced by updates, do not edit in a project.
'use strict';
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (f, d = '') => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch (e) { return d; } };
const readJSON = (f, d = {}) => { try { return JSON.parse(read(f)); } catch (e) { return d; } };
const exists = f => fs.existsSync(path.join(root, f));
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 10000, ...opts });
  return r.status === 0 ? (r.stdout || '').trim() : null;
};
const git = (...a) => run('git', a);
const gh = (...a) => run('gh', ['api', ...a], { timeout: 8000 });

// Which GitHub repo is this copy? Judged by the remote, so a new repo made from the template is not mistaken for it.
function repoSlug() {
  const url = git('remote', 'get-url', 'origin') || '';
  const m = url.replace(/\.git$/, '').match(/[/:]([^/:]+\/[^/]+)$/);
  return m ? m[1] : '';
}
const config = () => readJSON('kit.json');
const isTemplate = () => {
  const t = (config().templateRepo || '').toLowerCase();
  return !!t && repoSlug().toLowerCase().endsWith(t.split('/')[1] || t);
};
const modules = () => {
  const c = config();
  return new Set([...(c.modules || []), ...(c.team ? ['team'] : [])]);
};

// Which task is next, from the open issues (kit/guides/tasks.md). Pure, so the template's self-test can check it.
function planTasks(issues, { team = false, me = '', notTasks = ['owner-step'] } = {}) {
  const L = i => i.labels.map(l => l.name);
  const has = (i, n) => L(i).includes(n);
  const rank = i => { const p = L(i).find(n => /^P[1-3]$/.test(n)); return (p ? +p[1] : 4) * 1e6 + i.number; };
  const line = i => '#' + i.number + ' ' + i.title + (L(i).length ? ' [' + L(i).join(', ') + ']' : '');
  // A task waits while any issue on its "Needs:" line is still open, so a chain runs in order with no labels to update.
  const open = new Set(issues.map(i => i.number));
  const waitsOn = i => (((String(i.body || '').match(/^\**Needs:?\**:?\s*(.*)$/mi) || [])[1] || '').match(/#\d+/g) || []).map(n => +n.slice(1));
  // Not Claude's work: owner steps and anything a project's own jobs open (kit.json "notTasks").
  // A checkpoint is planned with the owner, so it stays Claude's even if it also carries owner-step.
  const notTask = i => notTasks.some(n => has(i, n) && !(n === 'owner-step' && has(i, 'checkpoint')));
  const skip = ['blocked', 'parked', 'needs-input', 'in-progress', 'health-check'];
  const free = issues.filter(i => !notTask(i) && !skip.some(s => has(i, s)) && !waitsOn(i).some(n => open.has(n)) && (!team || !i.assignees.length || i.assignees.some(a => a.login === me))).sort((a, b) => rank(a) - rank(b));
  const mine = team ? free.filter(i => i.assignees.some(a => a.login === me)) : [];
  const next = (mine.length ? mine : free)[0] || null;
  const pending = issues.filter(i => !has(i, 'parked') && !has(i, 'health-check') && (!notTask(i) || has(i, 'owner-step')));
  // Nothing ready: follow each task's Needs line down to what everything really waits on.
  const byNum = new Map(issues.map(i => [i.number, i]));
  const roots = new Map();
  const walk = (i, seen = new Set()) => {
    if (seen.has(i.number)) return; seen.add(i.number);
    const deps = waitsOn(i).map(n => byNum.get(n)).filter(Boolean);
    if (deps.length) deps.forEach(d => walk(d, seen)); else roots.set(i.number, i);
  };
  if (!next) pending.forEach(i => walk(i));
  const why = i => has(i, 'owner-step') ? 'a step only the owner can do' : has(i, 'needs-input') ? 'waits on an answer' : has(i, 'blocked') ? 'blocked outside the issues, often an owner setup step'
    : has(i, 'in-progress') ? 'in progress in another window' : i.assignees.length ? 'assigned to ' + i.assignees.map(a => a.login).join(', ') : 'not ready';
  return { next, free, pending, roots: [...roots.values()].sort((a, b) => rank(a) - rank(b)), has, line, why,
    ownerSteps: issues.filter(i => has(i, 'owner-step') && !has(i, 'checkpoint')).sort((a, b) => rank(a) - rank(b)),
    busy: issues.filter(i => has(i, 'in-progress')), asks: issues.filter(i => has(i, 'needs-input')), health: issues.filter(i => has(i, 'health-check')) };
}

// "row 3", "rows 3, 5", "rows 13 to 18", "rows 13-18" all name rows; "#41" names an issue and is read apart.
function needsRows(cell) {
  const t = String(cell).replace(/#\d+/g, ' ');
  if (!/rows?\b/i.test(t)) return [];
  const out = [];
  for (const m of t.matchAll(/(\d+)\s*(?:-|–|to)\s*(\d+)|(\d+)/gi)) {
    if (m[3]) out.push(+m[3]);
    else for (let n = +m[1]; n <= +m[2] && n - m[1] < 200; n++) out.push(n);
  }
  return out;
}

// Reads docs/migration-tasks.md (template/MIGRATE.md, its format) into rows. Pure, so the self-test can check it.
function parseMigrationTasks(text) {
  const lines = String(text).split('\n').filter(l => /^\s*\|/.test(l));
  const cells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  const head = cells(lines[0] || '').map(h => h.toLowerCase());
  const col = n => head.findIndex(h => h.startsWith(n));
  const [ci, cIssue, cTitle, cLabels, cNeeds, cWhat] = ['row', 'issue', 'title', 'labels', 'needs', 'what'].map(col);
  return lines.slice(1).map(cells).filter(c => /^\d+$/.test(c[ci] || '')).map(c => ({
    row: +c[ci], issue: +((c[cIssue] || '').match(/\d+/) || [0])[0] || 0, title: c[cTitle] || '',
    labels: (c[cLabels] || '').split(',').map(x => x.trim()).filter(Boolean),
    needsRows: needsRows(c[cNeeds] || ''),
    needsIssues: ((c[cNeeds] || '').match(/#\d+/g) || []).map(x => +x.slice(1)),
    needsText: c[cNeeds] || '',
    what: cWhat >= 0 ? (c[cWhat] || '') : '',
  }));
}

// Why a task file can't be read safely, or '' when it can. An older move wrote a different layout (no Issue column):
// reading it as if every row were new would make a second copy of tasks that are already issues.
function migrationLayoutProblem(text) {
  const head = String(text).split('\n').find(l => /^\s*\|\s*row\s*\|/i.test(l));
  if (!head) return 'no task table with a Row column';
  if (!/\|\s*issue\s*\|/i.test(head)) return 'older layout with no Issue column';
  return '';
}

// Words from the pre-kit setup that old issues still carry; the kit's own names replace them.
const OLD_WORDS = [[/node tools\/check-all\.js/g, 'node kit/check.js'], [/tools\/check-all\.js/g, 'kit/check.js']];
const fixOldWords = s => OLD_WORDS.reduce((t, [re, to]) => t.replace(re, to), String(s || ''));

// The selfship module's folder rule (kit/guides/self-ship.md): a pull request titled with the writer's prefix may change
// only files in its folder. Pure, so the self-test can check it.
function selfShipProblems({ title = '', changed = [], selfShip = {} }) {
  const folder = String(selfShip.folder || '').replace(/^\.?\/+/, '').replace(/\/*$/, '/');
  const prefix = String(selfShip.titlePrefix || '');
  if (!prefix || folder === '/' || folder.includes('..')) return ['kit.json "selfShip" needs a titlePrefix and a folder inside the repo'];
  if (!String(title).toLowerCase().startsWith(prefix.toLowerCase())) return [];
  const outside = changed.filter(f => f && !f.startsWith(folder));
  return outside.length ? ['"' + prefix.trim() + '" pull requests may change only ' + folder + ', but this one changes ' + outside.slice(0, 5).join(', ') + (outside.length > 5 ? ' and ' + (outside.length - 5) + ' more' : '')] : [];
}

// The app's own tests (kit/guides/proof.md): pages listed in tools/smoke.js plus commands in tools/checks.js.
// With neither, a green check says nothing about whether the app works.
function appTests() {
  const load = f => { try { delete require.cache[require.resolve(path.join(root, f))]; return require(path.join(root, f)); } catch (e) { return null; } };
  const smoke = exists('tools/smoke.js') ? load('tools/smoke.js') : null;
  const own = exists('tools/checks.js') ? load('tools/checks.js') : null;
  return { pages: ((smoke || {}).pages || []).length, own: Array.isArray(own) ? own.length : 0 };
}

// Opens a web address and returns { status, body }, or { unreachable: why } when this computer could not reach it
// at all (no network, a blocked host). Local addresses use Node; outside ones use curl when it is there, because a
// cloud session reaches the internet only through a proxy that curl knows about.
async function httpGet(url, { headers = {}, timeout = 20000 } = {}) {
  const local = /^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url);
  if (!local) {
    const r = spawnSync('curl', ['-sS', '-L', '-m', String(Math.ceil(timeout / 1000)), '-o', '-', '-w', '\n%{http_code}', ...Object.entries(headers).flatMap(([k, v]) => ['-H', k + ': ' + v]), url], { encoding: 'utf8', timeout: timeout + 5000, maxBuffer: 20 * 1048576 });
    if (!(r.error && r.error.code === 'ENOENT')) {
      if (r.status !== 0) return { unreachable: (r.stderr || String(r.error || 'curl exit ' + r.status)).trim().split('\n').pop().replace(/^curl: \(\d+\) /, '').slice(0, 160) };
      const i = r.stdout.lastIndexOf('\n');
      return { status: +r.stdout.slice(i + 1), body: r.stdout.slice(0, i) };
    }
  }
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeout), redirect: 'follow' });
    return { status: res.status, body: await res.text() };
  } catch (e) { return { unreachable: String((e.cause && e.cause.code) || e.name || e.message) }; }
}

// One page of the app test: '' when it opened and showed what it should, else what was wrong.
// `expect` is one text or a list; every text in the list must be on the page.
function pageProblem(page, res) {
  if (res.unreachable) return 'could not be reached (' + res.unreachable + ')';
  const want = page.status || 200;
  if (res.status !== want) return 'answered ' + res.status + ' instead of ' + want;
  const missing = [].concat(page.expect || []).filter(w => !res.body.includes(w));
  return missing.length ? 'opened but did not show ' + missing.map(w => '"' + w + '"').join(' and ') + '. It said: ' + res.body.replace(/\s+/g, ' ').slice(0, 120) : '';
}

module.exports = { appTests, httpGet, pageProblem, selfShipProblems, root, read, readJSON, exists, run, git, gh, repoSlug, config, isTemplate, modules, planTasks, parseMigrationTasks, migrationLayoutProblem, fixOldWords };
