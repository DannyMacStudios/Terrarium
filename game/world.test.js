// Proof that the world's rules hold. Run by `node kit/check.js` (tools/checks.js) with Node's own test tool.
// Each rule listed in world.js (RULES) has a test here; a new rule comes with a new test.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const World = require('./world.js');
const Draw = require('./draw.js');

const live = (world, seconds) => { for (let i = 0; i < seconds; i++) World.step(world); return world; };
const jar = () => World.create(0, 42);

test('a new jar starts with one small frond, damp soil and a snail out crawling', () => {
  const w = jar();
  assert.equal(World.fronds(w).length, 1);
  assert.equal(World.isDry(w), false);
  assert.equal(w.creature.mode, 'crawl');
});

test('the soil dries out over about half an hour', () => {
  const w = jar();
  w.moisture = 100;
  live(w, 20 * 60);
  assert.ok(w.moisture > 0 && w.moisture < 50, 'still some water after 20 minutes');
  live(w, 12 * 60);
  assert.equal(World.soilWord(w), 'dry');
});

test('misting makes the soil wetter, up to full and no further', () => {
  const w = jar();
  w.moisture = 10;
  World.mist(w);
  assert.equal(w.moisture, 10 + World.MIST_ADDS);
  for (let i = 0; i < 10; i++) World.mist(w);
  assert.equal(w.moisture, 100);
  assert.equal(w.mists, 11);
});

test('the fern grows while the soil is not dry: new fronds appear and get bigger', () => {
  const w = jar();
  const first = World.fronds(w)[0];
  live(w, 120);
  const after = World.fronds(w);
  assert.ok(after.length >= 2, 'a second frond within two minutes');
  assert.ok(after[0] > first, 'the first frond got bigger');
});

test('the fern stops growing while the soil is dry, and starts again after a mist', () => {
  const w = jar();
  w.moisture = 0;
  live(w, 600);
  assert.equal(w.plant.growth, 0);
  World.mist(w);
  live(w, 60);
  assert.ok(w.plant.growth > 0);
});

test('the fern stops at full size and says so', () => {
  const w = jar();
  w.plant.growth = World.FULL_GROWN - 5;
  w.moisture = 100;
  live(w, 60);
  assert.equal(w.plant.growth, World.FULL_GROWN);
  assert.equal(World.fronds(w).length, World.MAX_FRONDS);
  assert.ok(World.fullGrown(w));
  assert.match(World.describe(w, 0).fern, /fully grown/);
});

test('the snail moves within a few seconds, wanders, rests, and never leaves the jar', () => {
  const w = jar();
  const start = w.creature.x;
  live(w, 3);
  assert.notEqual(w.creature.x, start, 'moved in the first three seconds');
  const seen = new Set();
  let lo = 1, hi = 0;
  for (let i = 0; i < 1500; i++) {
    w.moisture = 80;
    World.step(w);
    seen.add(w.creature.mode);
    lo = Math.min(lo, w.creature.x); hi = Math.max(hi, w.creature.x);
  }
  assert.ok(seen.has('crawl') && seen.has('rest'), 'it both crawls and rests');
  assert.ok(lo >= 0 && hi <= 1, 'it stays between the glass walls');
  assert.ok(hi - lo > 0.3, 'it covers real ground');
});

test('the snail tucks into its shell while the soil is dry and comes back out after a mist', () => {
  const w = jar();
  w.moisture = 0;
  World.step(w);
  const x = w.creature.x;
  live(w, 100);
  assert.equal(w.creature.mode, 'hide');
  assert.equal(w.creature.x, x, 'it does not move while hidden');
  World.mist(w);
  live(w, 10);
  assert.notEqual(w.creature.mode, 'hide');
  assert.match(World.describe(w, 0).snail, /crawl|rest/);
});

test('the jar catches up on the time it was closed, and a clock set backwards does no harm', () => {
  const w = jar();
  assert.equal(World.advance(w, 999), 0, 'under a second: nothing yet');
  assert.equal(World.advance(w, 10 * 60 * 1000), 600);
  assert.equal(w.ticks, 600);
  assert.ok(World.fronds(w).length > 1);
  const away = World.advance(w, 10 * 60 * 1000 + 3 * 86400000);
  assert.equal(away, World.MAX_CATCH_UP, 'a long absence is capped');
  assert.equal(World.isDry(w), true, 'and the soil has dried out');
  assert.equal(w.seenAt, 10 * 60 * 1000 + 3 * 86400000);
  assert.equal(World.advance(w, 5), 0);
  assert.equal(w.seenAt, 5);
});

test('the same jar always plays out the same way', () => {
  const a = live(World.create(0, 7), 2000), b = live(World.create(0, 7), 2000);
  assert.deepEqual(a, b);
});

test('the jar says what it is doing in words, not only in pictures', () => {
  const w = jar();
  const d = World.describe(w, 2 * 86400000 + 5);
  assert.equal(d.day, 'Day 3');
  assert.equal(d.soil, 'Soil: wet (70%)');
  assert.match(d.fern, /^The fern has 1 frond and is growing\.$/);
  w.moisture = 5;
  assert.match(World.describe(w, 0).fern, /too thirsty/);
  assert.equal(World.describe(w, 0).soil, 'Soil: dry (5%)');
});

test('coming back after a while gets one true sentence about what changed', () => {
  const w = jar();
  assert.equal(World.awayNews(w, 30, 1, false), '', 'a moment away is not news');
  live(w, 3600);
  assert.equal(World.awayNews(w, 3600, 1, false), 'While you were away for about 1 hour, the fern grew ' + (World.fronds(w).length - 1) + ' new fronds and the soil dried out.');
  assert.match(World.awayNews(w, 2 * 86400, World.fronds(w).length, true), /about 2 days, the soil stayed dry, so nothing grew\.$/);
});

// Saving (RULES.md, Safety: updates never wipe user data).
test('a saved jar comes back exactly as it was', () => {
  const w = live(jar(), 500);
  World.mist(w);
  const back = World.load(World.save(w), w.seenAt);
  assert.deepEqual(back, w);
});

test('a save from a newer version keeps what this version does not know about', () => {
  const w = live(jar(), 50);
  const newer = Object.assign(JSON.parse(World.save(w)), { v: 7, weather: 'rain', creature: Object.assign({}, w.creature, { name: 'Shelly' }) });
  const back = World.load(JSON.stringify(newer), w.seenAt);
  assert.equal(back.v, 7);
  assert.equal(back.weather, 'rain');
  assert.equal(back.creature.name, 'Shelly');
  assert.equal(back.plant.growth, w.plant.growth);
});

test('a damaged save is tidied, not trusted, and rubbish is refused', () => {
  const back = World.load(JSON.stringify({ v: 1, moisture: 9999, plant: { growth: 'lots' }, creature: { x: -4, dir: 0, mode: 'fly' }, seenAt: 99999999999999 }), 1000);
  assert.equal(back.moisture, 100);
  assert.equal(back.plant.growth, 0);
  assert.ok(back.creature.x >= 0 && back.creature.x <= 1);
  assert.equal(back.creature.dir, 1);
  assert.equal(back.creature.mode, 'crawl');
  assert.equal(back.seenAt, 1000, 'a time in the future is pulled back to now');
  World.step(back);
  assert.equal(World.load('not a jar', 0), null);
  assert.equal(World.load('[1,2]', 0), null);
  assert.equal(World.load('{"moisture":50}', 0), null);
});

// Drawing: the picture is built for every kind of jar without a slip.
test('every kind of jar draws as a whole, sound picture', () => {
  const jars = {
    'new': jar(),
    'ten minutes in': live(jar(), 600),
    'dried out': live(jar(), 3000),
    'fully grown, snail heading left': Object.assign(jar(), { plant: { kind: 'fern', growth: World.FULL_GROWN }, creature: { kind: 'snail', x: 0.9, dir: -1, mode: 'rest', modeLeft: 3 } }),
  };
  for (const [name, w] of Object.entries(jars)) {
    const svg = Draw.scene(w);
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), name);
    assert.ok(!/NaN|undefined|Infinity/.test(svg), name + ': no broken numbers');
    assert.equal((svg.match(/<g[ >]/g) || []).length, (svg.match(/<\/g>/g) || []).length, name + ': every group is closed');
    for (const id of ['layer-soil', 'layer-plant', 'layer-creature', 'layer-dew', 'layer-mist']) assert.ok(svg.includes('id="' + id + '"'), name + ': ' + id);
    const at = Draw.creaturePlace(w);
    assert.ok(at.x > 60 && at.x < 240 && at.y > 290 && at.y < 310, name + ': the snail sits on the soil inside the glass');
  }
  assert.ok(Draw.plant(jars['fully grown, snail heading left']).length > Draw.plant(jars['new']).length, 'a grown fern has more to draw');
  assert.ok(Draw.creature(jars['dried out']).includes('snail-hide'));
});

// The game works with no network after it loads (RULES.md, Quality).
test('the game asks the internet for nothing', () => {
  const root = path.join(__dirname, '..');
  const shipped = ['index.html', ...fs.readdirSync(__dirname).filter(f => !f.endsWith('.test.js')).map(f => 'game/' + f)];
  for (const f of shipped) {
    const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
    assert.ok(!/https?:\/\//.test(text), f + ' names a web address');
    assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts)\b/.test(text), f + ' has a way to call out');
  }
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const m of page.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (m[1].startsWith('data:')) continue;
    assert.ok(fs.existsSync(path.join(root, m[1])), 'index.html points at ' + m[1] + ', which is not in the repo');
  }
});
