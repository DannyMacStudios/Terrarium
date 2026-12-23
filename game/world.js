// The rules of the world. No screen and no browser in here: only numbers, so every rule can be
// tested by a command (game/world.test.js). Drawing lives in game/draw.js, the page glue in game/app.js.
// The world moves in ticks. One tick is one second of real time, and the jar catches up on the
// seconds it missed while the page was closed.
(function (root) {
  'use strict';

  var VERSION = 1;
  var SAVE_KEY = 'terrarium.world';
  var TICK_MS = 1000;
  var MAX_CATCH_UP = 6 * 60 * 60;      // ticks; the soil is dry long before this, so nothing is lost

  // Soil
  var DRY_BELOW = 15;                  // under this the fern stops growing and the snail tucks in
  var WET_FROM = 60;
  var DRAIN_PER_TICK = 100 / 1800;     // a full jar dries out in about half an hour
  var MIST_ADDS = 20;

  // Fern: frond number i starts to show once growth reaches FROND_AT[i], then takes a while to reach full size.
  var MAX_FRONDS = 9;
  var FROND_AT = [], FROND_GROWS_FOR = [];
  (function () {
    var at = 0;
    for (var i = 0; i < MAX_FRONDS; i++) {
      var need = 30 * Math.pow(1.8, i);
      FROND_AT.push(Math.round(at));
      FROND_GROWS_FOR.push(Math.round(need * 1.5));
      at += need;
    }
  })();
  var FULL_GROWN = FROND_AT[MAX_FRONDS - 1] + FROND_GROWS_FOR[MAX_FRONDS - 1];

  // Snail
  var SNAIL_SPEED = 0.012;             // of the jar's width per tick
  var SNAIL_MIN = 0.06, SNAIL_MAX = 0.94;

  // What is in the jar, in plain words. The scorecard counts these, and each rule has a test.
  var KINDS = { plants: ['fern'], creatures: ['snail'], actions: ['mist'] };
  var RULES = [
    'The soil dries out over about half an hour.',
    'Misting makes the soil wetter.',
    'The fern grows only while the soil is not dry.',
    'The snail wanders along the soil, resting now and then.',
    'The snail tucks into its shell while the soil is dry.',
    'The jar catches up on the time it was closed.'
  ];

  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function num(v, fallback, lo, hi) { return typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : fallback; }

  // A small, repeatable source of chance (mulberry32). Its state is saved with the world, so the same
  // world always plays out the same way, which is what lets the tests be exact.
  function chance(world) {
    world.rng = (world.rng + 0x6D2B79F5) >>> 0;
    var t = world.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function create(now, seed) {
    now = typeof now === 'number' ? now : Date.now();
    return {
      v: VERSION,
      born: now,
      seenAt: now,
      ticks: 0,
      rng: (typeof seed === 'number' ? seed : Math.floor(Math.random() * 4294967296)) >>> 0,
      moisture: 70,
      mists: 0,
      plant: { kind: 'fern', growth: 0 },
      creature: { kind: 'snail', x: 0.62, dir: 1, mode: 'crawl', modeLeft: 30 }
    };
  }

  function isDry(world) { return world.moisture < DRY_BELOW; }
  function soilWord(world) { return isDry(world) ? 'dry' : world.moisture < WET_FROM ? 'damp' : 'wet'; }

  // One second in the jar.
  function step(world) {
    world.ticks += 1;
    world.moisture = clamp(world.moisture - DRAIN_PER_TICK, 0, 100);
    var dry = isDry(world);

    if (!dry && world.plant.growth < FULL_GROWN) world.plant.growth = Math.min(FULL_GROWN, world.plant.growth + 1);

    var c = world.creature;
    if (dry) { c.mode = 'hide'; c.modeLeft = 0; return world; }
    if (c.mode === 'hide') { c.mode = 'rest'; c.modeLeft = 3; }
    if (c.mode === 'crawl') {
      c.x += c.dir * SNAIL_SPEED;
      if (c.x <= SNAIL_MIN) { c.x = SNAIL_MIN; c.dir = 1; }
      if (c.x >= SNAIL_MAX) { c.x = SNAIL_MAX; c.dir = -1; }
    }
    c.modeLeft -= 1;
    if (c.modeLeft <= 0) {
      if (c.mode === 'crawl') { c.mode = 'rest'; c.modeLeft = 4 + Math.floor(chance(world) * 10); }
      else { c.mode = 'crawl'; c.modeLeft = 20 + Math.floor(chance(world) * 40); if (chance(world) < 0.3) c.dir = -c.dir; }
    }
    return world;
  }

  // Catch the world up to the clock. Returns how many seconds it lived through.
  function advance(world, now) {
    if (now < world.seenAt) { world.seenAt = now; return 0; }      // the device clock was set back
    var due = Math.floor((now - world.seenAt) / TICK_MS);
    if (due <= 0) return 0;
    var run = Math.min(due, MAX_CATCH_UP);
    for (var i = 0; i < run; i++) step(world);
    world.seenAt += due * TICK_MS;
    return run;
  }

  function mist(world) {
    world.moisture = clamp(world.moisture + MIST_ADDS, 0, 100);
    world.mists += 1;
    return world;
  }

  // The fern as the screen needs it: one entry per frond, each with a size from 0 (just showing) to 1 (full).
  function fronds(world) {
    var g = world.plant.growth, out = [];
    for (var i = 0; i < MAX_FRONDS; i++) if (g >= FROND_AT[i]) out.push(clamp((g - FROND_AT[i]) / FROND_GROWS_FOR[i], 0, 1));
    return out;
  }
  function fullGrown(world) { return world.plant.growth >= FULL_GROWN; }

  function day(world, now) { return Math.floor(Math.max(0, now - world.born) / 86400000) + 1; }

  // What the jar says about itself, in words, so nothing is told by colour or picture alone.
  function describe(world, now) {
    var n = fronds(world).length;
    var fern = 'The fern has ' + n + (n === 1 ? ' frond' : ' fronds') +
      (fullGrown(world) ? ' and is fully grown.' : isDry(world) ? ' and is too thirsty to grow.' : ' and is growing.');
    var c = world.creature;
    var snail = c.mode === 'hide' ? 'The snail has tucked into its shell until the soil is damp again.'
      : c.mode === 'rest' ? 'The snail is having a rest.' : 'The snail is out for a crawl.';
    return {
      day: 'Day ' + day(world, typeof now === 'number' ? now : world.seenAt),
      soil: 'Soil: ' + soilWord(world) + ' (' + Math.round(world.moisture) + '%)',
      fern: fern,
      snail: snail
    };
  }

  // What changed while the page was closed, in one sentence. Empty when the jar was only away a moment.
  function awayNews(world, secondsAway, frondsBefore, wasDry) {
    if (secondsAway < 90) return '';
    var m = Math.round(secondsAway / 60), h = Math.round(secondsAway / 3600), d = Math.round(secondsAway / 86400);
    var span = m < 60 ? m + (m === 1 ? ' minute' : ' minutes') : h < 24 ? 'about ' + h + (h === 1 ? ' hour' : ' hours') : 'about ' + d + (d === 1 ? ' day' : ' days');
    var grew = fronds(world).length - frondsBefore, parts = [];
    if (grew > 0) parts.push('the fern grew ' + grew + (grew === 1 ? ' new frond' : ' new fronds'));
    if (isDry(world) && !wasDry) parts.push('the soil dried out');
    else if (isDry(world)) parts.push('the soil stayed dry, so nothing grew');
    if (!parts.length) parts.push(fullGrown(world) ? 'the fern stayed fully grown' : 'the fern kept growing');
    return 'While you were away for ' + span + ', ' + parts.join(' and ') + '.';
  }

  // Saving. A saved jar is never thrown away for being old or for holding things this version does not
  // know: known fields are checked and tidied, unknown ones are carried along untouched (RULES.md, Safety).
  function save(world) { return JSON.stringify(world); }

  function load(text, now) {
    var saved;
    try { saved = JSON.parse(text); } catch (e) { return null; }
    if (!saved || typeof saved !== 'object' || Array.isArray(saved) || typeof saved.v !== 'number') return null;
    now = typeof now === 'number' ? now : Date.now();
    var w = create(now, 1), k;
    for (k in saved) if (Object.prototype.hasOwnProperty.call(saved, k) && k !== '__proto__') w[k] = saved[k];
    w.v = Math.max(VERSION, saved.v);
    w.born = num(saved.born, now, 0, now);
    w.seenAt = num(saved.seenAt, now, 0, now);
    w.ticks = num(saved.ticks, 0, 0, Infinity);
    w.rng = num(saved.rng, 1, 0, 4294967295) >>> 0;
    w.moisture = num(saved.moisture, 60, 0, 100);
    w.mists = num(saved.mists, 0, 0, Infinity);
    var p = saved.plant && typeof saved.plant === 'object' ? saved.plant : {};
    w.plant = Object.assign({}, p, { kind: 'fern', growth: num(p.growth, 0, 0, FULL_GROWN) });
    var c = saved.creature && typeof saved.creature === 'object' ? saved.creature : {};
    w.creature = Object.assign({}, c, {
      kind: 'snail',
      x: num(c.x, 0.3, SNAIL_MIN, SNAIL_MAX),
      dir: c.dir === -1 ? -1 : 1,
      mode: c.mode === 'rest' || c.mode === 'hide' ? c.mode : 'crawl',
      modeLeft: num(c.modeLeft, 10, 0, 600)
    });
    return w;
  }

  var api = {
    VERSION: VERSION, SAVE_KEY: SAVE_KEY, TICK_MS: TICK_MS, MAX_CATCH_UP: MAX_CATCH_UP,
    DRY_BELOW: DRY_BELOW, MIST_ADDS: MIST_ADDS, MAX_FRONDS: MAX_FRONDS, FULL_GROWN: FULL_GROWN,
    KINDS: KINDS, RULES: RULES,
    create: create, step: step, advance: advance, mist: mist,
    fronds: fronds, fullGrown: fullGrown, isDry: isDry, soilWord: soilWord, describe: describe, awayNews: awayNews,
    save: save, load: load
  };
  root.TerrariumWorld = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : this);
