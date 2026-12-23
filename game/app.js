// The page glue: loads the saved jar, keeps the world ticking, paints what changed and saves it again.
// All the rules are in world.js and all the shapes in draw.js; nothing here decides how the world works.
(function () {
  'use strict';
  var World = self.TerrariumWorld, Draw = self.TerrariumDraw;
  var jar = document.getElementById('jar');
  var statusEl = document.getElementById('status');
  var newsEl = document.getElementById('news');
  var noteEl = document.getElementById('note');
  var mistBtn = document.getElementById('mist');

  // The jar is kept in this browser's own storage (localStorage), which never leaves the device.
  function readSaved() { try { return localStorage.getItem(World.SAVE_KEY); } catch (e) { return null; } }
  function writeSaved(key, text) { try { localStorage.setItem(key, text); return true; } catch (e) { return false; } }

  var now = Date.now();
  var saved = readSaved();
  var world = saved ? World.load(saved, now) : null;
  // A save that cannot be read is set aside, never overwritten.
  if (saved && !world) writeSaved(World.SAVE_KEY + '.unreadable', saved);
  var fresh = !world;
  if (!world) world = World.create(now);

  var frondsBefore = World.fronds(world).length, wasDry = World.isDry(world);
  var secondsAway = Math.max(0, (now - world.seenAt) / 1000);
  World.advance(world, now);

  jar.innerHTML = Draw.scene(world);
  var layer = {};
  ['soil', 'plant', 'creature', 'dew', 'mist'].forEach(function (name) { layer[name] = jar.querySelector('#layer-' + name); });
  var shown = { soil: Draw.soil(world), plant: Draw.plant(world), creature: Draw.creature(world), dew: Draw.dew(world) };

  function line(text) { var s = document.createElement('span'); s.textContent = text; return s; }
  function paint() {
    ['soil', 'plant', 'creature', 'dew'].forEach(function (name) {
      var next = Draw[name](world);
      if (next !== shown[name]) { layer[name].innerHTML = next; shown[name] = next; }
    });
    var at = Draw.creaturePlace(world);
    layer.creature.style.transform = 'translate(' + at.x + 'px,' + at.y + 'px)';
    var d = World.describe(world, Date.now());
    var text = d.day + ' · ' + d.soil + '\n' + d.fern + '\n' + d.snail;
    if (text !== shown.status) {
      shown.status = text;
      statusEl.textContent = '';
      text.split('\n').forEach(function (t, i) { if (i) statusEl.appendChild(document.createElement('br')); statusEl.appendChild(line(t)); });
    }
  }

  var saveOk = true;
  function save() {
    var ok = writeSaved(World.SAVE_KEY, World.save(world));
    if (!ok && saveOk) noteEl.textContent = 'This browser is not letting the jar be saved, so it will start again next time. Nothing is sent anywhere.';
    saveOk = ok;
  }

  function tick() {
    var lived = World.advance(world, Date.now());
    if (!lived) return;
    paint();
    if (world.ticks % 10 === 0 || lived > 10) save();
  }

  function drops() {
    if (self.matchMedia && self.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var out = '';
    for (var i = 0; i < 16; i++) {
      out += '<ellipse class="drop" cx="' + Math.round(62 + Math.random() * 176) + '" cy="' + Math.round(96 + Math.random() * 90) +
        '" rx="2" ry="3.2" fill="#7fb9d6" style="animation-delay:' + Math.round(Math.random() * 350) + 'ms"/>';
    }
    layer.mist.innerHTML = out;
    setTimeout(function () { layer.mist.innerHTML = ''; }, 1600);
  }

  mistBtn.addEventListener('click', function () {
    var full = world.moisture >= 100;
    World.mist(world);
    paint();
    drops();
    save();
    newsEl.textContent = full ? 'The jar is as wet as it gets.' : 'You misted the jar.';
  });

  // Browsers slow or stop timers on a hidden page, so the jar saves when it is hidden and catches up when it is back.
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); else tick(); });
  self.addEventListener('pagehide', save);

  paint();
  save();
  newsEl.textContent = fresh ? 'A new jar. Keep the soil damp and see what grows.' : World.awayNews(world, secondsAway, frondsBefore, wasDry);
  setInterval(tick, 250);
})();
