// Proof that the page glue (app.js) starts, paints, saves and mists, using a stand-in for the browser.
// No real browser runs on GitHub (it costs about four times the minutes), so this is the closest look
// a command can take; the real-device checklist in RULES.md covers what only a phone can show.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const World = require('./world.js');
const Draw = require('./draw.js');

// The least of a browser that app.js touches.
function fakeBrowser({ stored = {}, clock = { now: 1000000 }, storageBroken = false } = {}) {
  const el = () => {
    const e = { innerHTML: '', style: {}, children: [], listeners: {}, _text: '' };
    Object.defineProperty(e, 'textContent', { get: () => e._text + e.children.map(c => c.textContent || '').join(''), set: v => { e._text = String(v); e.children = []; } });
    e.appendChild = c => { e.children.push(c); return c; };
    e.addEventListener = (type, fn) => { e.listeners[type] = fn; };
    return e;
  };
  const byId = { jar: el(), status: el(), news: el(), note: el(), mist: el() };
  const layers = {};
  byId.jar.querySelector = sel => (layers[sel] = layers[sel] || el());
  const document = { hidden: false, listeners: {}, getElementById: id => byId[id], createElement: () => el(), addEventListener: (t, fn) => { document.listeners[t] = fn; } };
  const localStorage = {
    getItem: k => { if (storageBroken) throw new Error('blocked'); return k in stored ? stored[k] : null; },
    setItem: (k, v) => { if (storageBroken) throw new Error('blocked'); stored[k] = String(v); },
  };
  const timers = [];
  const self = { TerrariumWorld: World, TerrariumDraw: Draw, listeners: {}, addEventListener: (t, fn) => { self.listeners[t] = fn; }, matchMedia: () => ({ matches: false }) };
  class FakeDate extends Date { static now() { return clock.now; } }
  const sandbox = { self, document, localStorage, Date: FakeDate, Math, setInterval: fn => timers.push(fn), setTimeout: () => 0 };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), sandbox, { filename: 'app.js' });
  return { byId, layers, stored, clock, tick: () => timers.forEach(fn => fn()), document, self };
}

test('first visit: the jar is drawn, described in words, greeted and saved on the device', () => {
  const b = fakeBrowser();
  assert.ok(b.byId.jar.innerHTML.startsWith('<svg'));
  assert.match(b.byId.status.textContent, /Day 1 · Soil: wet \(70%\)The fern has 1 frond and is growing\.The snail is out for a crawl\./);
  assert.match(b.byId.news.textContent, /^A new jar\./);
  const saved = JSON.parse(b.stored[World.SAVE_KEY]);
  assert.equal(saved.v, World.VERSION);
  assert.deepEqual(Object.keys(b.stored), [World.SAVE_KEY], 'one thing is stored, and it is the jar');
});

test('time passing moves the snail and grows the fern on screen', () => {
  const b = fakeBrowser();
  const place = b.layers['#layer-creature'].style.transform;
  b.clock.now += 5000; b.tick();
  assert.notEqual(b.layers['#layer-creature'].style.transform, place, 'the snail moved');
  b.clock.now += 120000; b.tick();
  assert.match(b.byId.status.textContent, /The fern has [2-9] fronds/);
  assert.ok(b.layers['#layer-plant'].innerHTML.length > 0, 'the fern was redrawn');
});

test('tapping Mist the jar wets the soil, says so and saves', () => {
  const b = fakeBrowser();
  b.clock.now += 600000; b.tick();
  const before = JSON.parse(b.stored[World.SAVE_KEY]).mists;
  b.byId.mist.listeners.click();
  const after = JSON.parse(b.stored[World.SAVE_KEY]);
  assert.equal(after.mists, before + 1);
  assert.equal(b.byId.news.textContent, 'You misted the jar.');
  assert.ok(b.layers['#layer-mist'].innerHTML.includes('class="drop"'), 'drops are shown');
  for (let i = 0; i < 6; i++) b.byId.mist.listeners.click();
  assert.equal(b.byId.news.textContent, 'The jar is as wet as it gets.');
});

test('coming back later: the same jar, caught up, with news of what changed', () => {
  const first = fakeBrowser();
  first.clock.now += 60000; first.tick();
  first.document.hidden = true; first.document.listeners.visibilitychange();
  const second = fakeBrowser({ stored: first.stored, clock: { now: first.clock.now + 2 * 3600000 } });
  assert.match(second.byId.news.textContent, /^While you were away for about 2 hours, the fern grew \d new fronds and the soil dried out\.$/);
  assert.match(second.byId.status.textContent, /Soil: dry \(0%\)/);
  assert.ok(second.layers['#layer-creature'] && second.byId.jar.innerHTML.includes('snail-hide'), 'the snail is shown tucked in');
  assert.equal(JSON.parse(second.stored[World.SAVE_KEY]).born, JSON.parse(first.stored[World.SAVE_KEY]).born, 'it is the same jar');
});

test('a save that cannot be read is set aside, not lost, and a browser that refuses to save is told plainly', () => {
  const b = fakeBrowser({ stored: { [World.SAVE_KEY]: 'scrambled' } });
  assert.equal(b.stored[World.SAVE_KEY + '.unreadable'], 'scrambled');
  assert.match(b.byId.news.textContent, /^A new jar\./);
  const blocked = fakeBrowser({ storageBroken: true });
  assert.ok(blocked.byId.jar.innerHTML.startsWith('<svg'), 'the jar still works');
  assert.match(blocked.byId.note.textContent, /not letting the jar be saved/);
});
