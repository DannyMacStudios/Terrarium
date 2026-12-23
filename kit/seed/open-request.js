// Opens one GitHub issue per request, for the selfship module (kit/guides/self-ship.md). Project file: copy or require
// it from the app's server code (never the phone's). It sends only the title and label: nothing about who asked.
//   const { openRequest } = require('../tools/open-request');
//   await openRequest({ token: process.env.GITHUB_ISSUES_TOKEN, repo: 'owner/repo', label: 'guide-request',
//                       prefix: 'Care guide: ', name: 'Arrowhead plant' })
// Returns { queued: false } without a token (the app keeps working), { queued: true, existed } otherwise.
'use strict';
const NAME = /^[A-Za-z][A-Za-z .'-]{0,58}$/;

async function openRequest({ token, repo, label, prefix, name, fetchImpl = globalThis.fetch }) {
  name = String(name || '').trim().replace(/\s+/g, ' ');
  if (!NAME.test(name)) throw new Error('not a plain name');
  if (!token) return { queued: false };
  const title = prefix + name;
  const h = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'self-ship' };
  // Asked before, open or closed? Then never ask twice. Pages of 100, up to 10.
  for (let page = 1; page <= 10; page++) {
    const r = await fetchImpl('https://api.github.com/repos/' + repo + '/issues?state=all&per_page=100&page=' + page + '&labels=' + encodeURIComponent(label), { headers: h });
    if (!r.ok) throw new Error('GitHub said ' + r.status);
    const list = await r.json();
    if (list.some(i => String(i.title).toLowerCase() === title.toLowerCase())) return { queued: true, existed: true };
    if (list.length < 100) break;
  }
  const made = await fetchImpl('https://api.github.com/repos/' + repo + '/issues', { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ title, labels: [label] }) });
  if (!made.ok) throw new Error('GitHub said ' + made.status);
  return { queued: true, existed: false, number: (await made.json()).number };
}

module.exports = { openRequest, NAME };
