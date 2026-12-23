// The scorecard: the same handful of measurements after every work window, so windows can be compared.
//   node tools/scorecard.js
// It plays the world's rules by command (no browser) and prints one line per measurement. What each
// line means, and which way is better, is in docs/SCORECARD.md. It advises; the owner's keep or undo decides.
'use strict';
const fs = require('fs');
const path = require('path');
const World = require('../game/world.js');

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const look = w => [World.fronds(w).length, World.soilWord(w), w.creature.mode, Math.round(w.creature.x * 100)].join('|');

// 1. Alive at a glance: the longest wait, over ten new jars, before anything visibly moves.
const firstMove = Math.max(...SEEDS.map(seed => {
  const w = World.create(0, seed), start = look(w);
  for (let s = 1; s <= 600; s++) { World.step(w); if (look(w) !== start) return s; }
  return Infinity;
}));

// 2 to 4. What the jar holds.
const actions = World.KINDS.actions.length;
const living = World.KINDS.plants.length + World.KINDS.creatures.length;
const rules = World.RULES.length;

// 5. Life while you are away: how long a new, closed jar keeps changing before it stands still.
const awayMinutes = Math.max(...SEEDS.map(seed => {
  const w = World.create(0, seed);
  let last = 0, was = look(w);
  for (let s = 1; s <= World.MAX_CATCH_UP; s++) { World.step(w); const now = look(w); if (now !== was) { last = s; was = now; } }
  return Math.round(last / 60);
}));

// 6. Room to grow: minutes of looked-after play before nothing new can happen.
const newThingsMinutes = (() => {
  const w = World.create(0, 1);
  let last = 0, most = World.fronds(w).length;
  for (let s = 1; s <= 24 * 3600; s++) { w.moisture = 80; World.step(w); const n = World.fronds(w).length; if (n > most) { most = n; last = s; } if (World.fullGrown(w)) break; }
  return Math.round(last / 60);
})();

// 7. Weight: what a player's phone has to download.
const root = path.join(__dirname, '..');
const shipped = ['index.html', ...fs.readdirSync(path.join(root, 'game')).filter(f => !f.endsWith('.test.js')).map(f => 'game/' + f)];
const kb = Math.round(shipped.reduce((n, f) => n + fs.statSync(path.join(root, f)).size, 0) / 102.4) / 10;

const rows = [
  ['Alive at a glance', firstMove + ' s', 'longest wait before something moves in a new jar'],
  ['Things to do', String(actions), 'ways a player can change the world'],
  ['Living things', String(living), 'kinds of plant and creature'],
  ['Rules of the world', String(rules), 'each one has a test'],
  ['Life while away', awayMinutes + ' min', 'how long a closed jar keeps changing'],
  ['Room to grow', newThingsMinutes + ' min', 'looked-after play before the last new thing appears'],
  ['Weight', kb + ' kB', 'what a phone downloads'],
];
for (const [name, value, what] of rows) console.log(name.padEnd(20) + value.padEnd(10) + what);
if (!isFinite(firstMove)) { console.error('Nothing moves in a new jar: the world is not alive.'); process.exit(1); }
