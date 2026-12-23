// The app test (a "smoke test"): opens the app's main pages and checks each shows what it should, so a green
// check means the app works, not only that the repo is tidy (kit/guides/proof.md).
//   node kit/smoke.js                 serves or starts the app on this computer and tests each page (node kit/check.js runs this)
//   node kit/smoke.js --base <url>    tests the same pages at that address instead
// The list belongs to the project: tools/smoke.js. Kit file: replaced by updates.
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const { root, exists, httpGet, pageProblem } = require('./lib');
process.chdir(root);

const args = process.argv.slice(2);
const baseArg = args.includes('--base') ? String(args[args.indexOf('--base') + 1] || '') : '';
let cfg = {};
try { cfg = exists('tools/smoke.js') ? require(path.join(root, 'tools/smoke.js')) : {}; } catch (e) { console.log('FAILED  tools/smoke.js does not load: ' + e.message); process.exit(1); }
const pages = cfg.pages || [];
if (!pages.length) { console.log('No pages listed in tools/smoke.js: nothing to test.'); process.exit(0); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
// A tiny file server for apps that are plain files: / gives index.html, /about gives about.html.
function serveFolder(folder) {
  const base = path.resolve(root, folder);
  const srv = http.createServer((q, r) => {
    const rel = decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '');
    const want = path.resolve(base, rel);
    const f = [want, path.join(want, 'index.html'), want + '.html'].find(p => (p === base || p.startsWith(base + path.sep)) && fs.existsSync(p) && fs.statSync(p).isFile());
    if (!f) { r.statusCode = 404; return r.end('Not found'); }
    r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream');
    fs.createReadStream(f).pipe(r);
  });
  return new Promise(res => srv.listen(0, '127.0.0.1', () => res({ base: 'http://127.0.0.1:' + srv.address().port, stop: () => srv.close() })));
}
// An app with its own server: start it, wait until it answers, stop it afterwards.
async function startApp(cmd, port) {
  const child = spawn(cmd[0], cmd.slice(1), { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore', shell: process.platform === 'win32' });
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 500));
    if (!(await httpGet(base + '/', { timeout: 2000 })).unreachable) return { base, stop: () => child.kill() };
    if (child.exitCode !== null) break;
  }
  child.kill();
  return null;
}

(async () => {
  let app;
  if (baseArg) app = { base: baseArg.replace(/\/+$/, ''), stop: () => {} };
  else if (Array.isArray(cfg.start) && cfg.start.length) app = await startApp(cfg.start, cfg.port || 4173);
  else if (typeof cfg.serve === 'string' && cfg.serve && exists(cfg.serve)) app = await serveFolder(cfg.serve);
  else { console.log('FAILED  tools/smoke.js lists pages but neither "serve" (a folder that exists) nor "start" (a command) says how to run the app here'); process.exit(1); }
  if (!app) { console.log('FAILED  the app did not start with: ' + cfg.start.join(' ') + ' (it must answer on PORT ' + (cfg.port || 4173) + ' within 20 seconds)'); process.exit(1); }
  let bad = 0;
  for (const p of pages) {
    const problem = pageProblem(p, await httpGet(app.base + (p.path || '/')));
    console.log((problem ? 'FAILED' : 'ok    ') + '  ' + (p.name || p.path || '/') + (problem ? ': ' + problem : ''));
    if (problem) bad++;
  }
  app.stop();
  process.exit(bad ? 1 : 0);
})();
