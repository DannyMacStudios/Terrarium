// Workflow security lint: catches the classic GitHub Actions mistakes before they reach GitHub.
// Runs inside `node kit/check.js` (so the push guard and the PR check both use it) and costs no Actions minutes.
// Standalone:  node kit/lint-workflows.js
// 📘 Why this exists: a workflow can be tricked (a pull request title or branch name pasted into a shell command
// runs as code), or can hold more power than it needs (a token that can write everything). These are the top
// causes of real Actions break-ins, so we check for them mechanically instead of trusting anyone to remember.
// Rules (each one is also explained in kit/guides/github-setup.md, "Workflow security rules"):
//   1. Every workflow declares `permissions:` at the top (least privilege), and never `write-all`.
//   2. Never `pull_request_target` or `workflow_run` (they run with secrets on other people's code).
//   3. No untrusted text inside a `run:` script: pass it through `env:` and use "$VAR" instead of ${{ github.event.* }}.
//   4. Third-party actions (anything but actions/* and github/*) must be pinned to a full 40-character commit hash.
//   5. A self-hosted runner never serves a workflow that pull requests can start.
const fs = require('fs');
const path = require('path');

const UNTRUSTED = /\$\{\{[^}]*(github\.event\.(?!number\b|action\b|repository\b)|github\.head_ref|github\.ref_name)[^}]*\}\}/;

function runBlocks(text) {
  // Returns [{ line, body }] for every `run:` step (inline or | / > block).
  const lines = text.split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(?:-\s+)?run:\s*(.*)$/);
    if (!m) continue;
    const base = m[1].length;
    if (/^[|>][-+]?\s*(#.*)?$/.test(m[2])) {
      const body = [];
      let j = i + 1;
      for (; j < lines.length; j++) {
        const ind = lines[j].match(/^(\s*)/)[1].length;
        if (lines[j].trim() !== '' && ind <= base) break;
        body.push(lines[j]);
      }
      out.push({ line: i + 1, body: body.join('\n') });
      i = j - 1;
    } else out.push({ line: i + 1, body: m[2] });
  }
  return out;
}

function lintWorkflow(file, text) {
  const bad = [];
  const code = text.replace(/^\s*#.*$/gm, ''); // ignore whole-line comments
  if (!/^permissions:/m.test(code)) bad.push(`${file}: add a top-level "permissions:" block (start with "contents: read")`);
  if (/^\s*permissions:\s*write-all/m.test(code)) bad.push(`${file}: permissions: write-all gives every power; list only what the job needs`);
  if (/^\s*(pull_request_target|workflow_run)\s*:/m.test(code) || /\bon:\s*\[?[^\n]*\b(pull_request_target|workflow_run)\b/.test(code))
    bad.push(`${file}: never use pull_request_target or workflow_run (they run with secrets on untrusted code)`);
  for (const r of runBlocks(code)) {
    if (UNTRUSTED.test(r.body)) bad.push(`${file}: a run: script (near line ${r.line}) pastes untrusted text; pass it with env: and use "$VAR"`);
  }
  for (const m of code.matchAll(/^\s*-?\s*uses:\s*([^\s#]+)/gm)) {
    const spec = m[1].replace(/['"]/g, '');
    if (spec.startsWith('./')) continue;
    const [name, ref = ''] = spec.split('@');
    const owner = name.split('/')[0].toLowerCase();
    if (spec.startsWith('docker://')) bad.push(`${file}: ${spec} is a container action; pin it to a digest or avoid it`);
    else if (owner !== 'actions' && owner !== 'github' && !/^[0-9a-f]{40}$/.test(ref))
      bad.push(`${file}: ${name} is a third-party action; pin it to a full commit hash (uses: ${name}@<40 characters>), not "${ref || 'no version'}"`);
  }
  const triggersByPr = /^\s{2}pull_request\s*:/m.test(code) || /\bon:\s*\[?[^\n]*\bpull_request\b/.test(code);
  if (triggersByPr && /^\s*runs-on:.*self-hosted/m.test(code)) bad.push(`${file}: a self-hosted runner must never serve a workflow that pull requests can start`);
  return bad;
}


function lint(root = require('path').join(__dirname, '..')) {
  const bad = [];
  const dir = path.join(root, '.github', 'workflows');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter(n => /\.ya?ml$/.test(n)).sort()) bad.push(...lintWorkflow(f, fs.readFileSync(path.join(dir, f), 'utf8')));
  // In the template, also lint the module workflows waiting in kit/workflows/ before any project installs them.
  const src = path.join(root, 'kit', 'workflows');
  if (fs.existsSync(src)) for (const f of fs.readdirSync(src).filter(n => /\.ya?ml$/.test(n)).sort()) bad.push(...lintWorkflow('kit/workflows/' + f, fs.readFileSync(path.join(src, f), 'utf8')));
  return bad;
}

module.exports = { lint, lintWorkflow };

if (require.main === module) {
  const bad = lint();
  console.log(bad.length ? 'FAILED  Workflow security rules\n  - ' + bad.join('\n  - ') : 'ok      Workflow security rules');
  process.exitCode = bad.length ? 1 : 0;
}
