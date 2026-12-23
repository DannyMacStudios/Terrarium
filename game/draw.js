// Draws the jar as SVG (a picture made of shapes, sharp at any size). Every function here takes the
// world and returns text, so the drawing can be checked by a command too (game/world.test.js).
// The picture is 300 wide and 400 tall; the page stretches it to fit the screen.
(function (root) {
  'use strict';
  var World = root.TerrariumWorld || (typeof require === 'function' ? require('./world.js') : null);

  var JAR = 'M88 44L88 62Q88 78 70 84Q40 96 40 130L40 340Q40 372 72 372L228 372Q260 372 260 340L260 130Q260 96 230 84Q212 78 212 62L212 44Z';
  var SOIL_Y = 300;
  var FERN_X = 140, FERN_Y = 304;
  // Which way each frond leans, in degrees from straight up (minus is left). The first ones are the middle of the plant.
  var LEAN = [4, -16, 26, -36, 46, -56, 64, -8, 72];
  var DEW = [[58, 150], [70, 205], [52, 250], [238, 140], [246, 215], [232, 262], [96, 118], [204, 112], [64, 182], [242, 178], [80, 236], [222, 238]];

  function r(n) { return Math.round(n * 10) / 10; }
  function rad(deg) { return deg * Math.PI / 180; }

  function soil(world) {
    var word = World.soilWord(world);
    var fill = word === 'dry' ? '#9a7850' : word === 'damp' ? '#6f4d31' : '#4f3622';
    var speck = word === 'dry' ? '#b9976b' : '#8a6644';
    return '<path d="M30 ' + SOIL_Y + 'Q95 291 150 ' + SOIL_Y + 'T270 ' + SOIL_Y + 'L270 380L30 380Z" fill="' + fill + '"/>' +
      '<g fill="' + speck + '"><circle cx="72" cy="322" r="2"/><circle cx="118" cy="338" r="1.6"/><circle cx="171" cy="318" r="2.2"/><circle cx="214" cy="332" r="1.8"/><circle cx="146" cy="352" r="1.5"/><circle cx="93" cy="350" r="1.7"/></g>' +
      '<g stroke="#5d5a55" stroke-width="1"><ellipse cx="66" cy="364" rx="13" ry="7" fill="#a9a59c"/><ellipse cx="97" cy="366" rx="10" ry="6" fill="#c3bfb5"/><ellipse cx="128" cy="364" rx="14" ry="7" fill="#99958d"/><ellipse cx="160" cy="366" rx="11" ry="6" fill="#b7b3aa"/><ellipse cx="191" cy="364" rx="13" ry="7" fill="#a39f97"/><ellipse cx="224" cy="365" rx="12" ry="6" fill="#c0bcb2"/></g>';
  }

  // One frond: a curved stem with pairs of leaflets, and a curled tip while it is young.
  function frond(lean, size, thirsty) {
    var f = 0.12 + 0.88 * size;
    var a = rad(lean * (thirsty ? 1.25 : 1));
    var len = (180 - 1.7 * Math.abs(lean)) * f;
    var droop = Math.abs(lean) * 0.25 * f + (thirsty ? 18 * f : 0);
    var x0 = FERN_X, y0 = FERN_Y;
    var x2 = x0 + len * Math.sin(a), y2 = y0 - len * Math.cos(a) + droop;
    var x1 = x0 + 0.6 * len * Math.sin(a * 0.35), y1 = y0 - 0.6 * len * Math.cos(a * 0.35);
    var stem = thirsty ? '#6f7f3f' : '#2f6f3c';
    var leafA = thirsty ? '#93a45a' : '#3f8f4f', leafB = thirsty ? '#a3b36a' : '#55a862';
    var out = '<path d="M' + r(x0) + ' ' + r(y0) + 'Q' + r(x1) + ' ' + r(y1) + ' ' + r(x2) + ' ' + r(y2) + '" fill="none" stroke="' + stem + '" stroke-width="' + r(1.2 + 1.6 * f) + '" stroke-linecap="round"/>';
    var pairs = Math.round(2 + 9 * size);
    for (var k = 1; k <= pairs; k++) {
      var t = 0.2 + 0.78 * k / (pairs + 1), u = 1 - t;
      var px = u * u * x0 + 2 * u * t * x1 + t * t * x2, py = u * u * y0 + 2 * u * t * y1 + t * t * y2;
      var tx = 2 * u * (x1 - x0) + 2 * t * (x2 - x1), ty = 2 * u * (y1 - y0) + 2 * t * (y2 - y1);
      var along = Math.atan2(ty, tx) * 180 / Math.PI;
      var leaf = (4 + 12 * f) * (1 - 0.7 * t);
      for (var side = -1; side <= 1; side += 2) {
        var turn = along + side * 62;
        var cx = px + Math.cos(rad(turn)) * leaf * 0.5, cy = py + Math.sin(rad(turn)) * leaf * 0.5;
        out += '<ellipse cx="' + r(cx) + '" cy="' + r(cy) + '" rx="' + r(leaf * 0.55) + '" ry="' + r(leaf * 0.2 + 0.6) + '" transform="rotate(' + r(turn) + ' ' + r(cx) + ' ' + r(cy) + ')" fill="' + (k % 2 ? leafA : leafB) + '"/>';
      }
    }
    if (size < 0.35) out += '<circle cx="' + r(x2) + '" cy="' + r(y2) + '" r="' + r(1.5 + 3 * f) + '" fill="none" stroke="' + stem + '" stroke-width="' + r(1 + f) + '"/>';
    return out;
  }

  function plant(world) {
    var sizes = World.fronds(world), thirsty = World.isDry(world), out = '';
    // Outer fronds first, so the middle of the plant sits on top.
    for (var i = sizes.length - 1; i >= 0; i--) out += frond(LEAN[i], Math.round(sizes[i] * 100) / 100, thirsty);
    return out + '<ellipse cx="' + FERN_X + '" cy="' + (FERN_Y + 1) + '" rx="9" ry="3.5" fill="#3b2a1b"/>';
  }

  // The snail, drawn facing right with its foot on the line y = 0; creatureAt() says where to put it.
  function creature(world) {
    var c = world.creature;
    var shell = function (cy) {
      return '<circle cx="-4" cy="' + cy + '" r="13" fill="#d39a55" stroke="#8a5a2b" stroke-width="1.5"/>' +
        '<path d="M-4 ' + cy + 'm0 -8a8 8 0 1 1 -8 8a5.5 5.5 0 1 1 5.5 5.5a3 3 0 1 1 3 -3" fill="none" stroke="#8a5a2b" stroke-width="1.5" stroke-linecap="round"/>';
    };
    if (c.mode === 'hide') return '<g class="snail snail-hide">' + shell(-12) + '</g>';
    var reach = c.mode === 'rest' ? 0.55 : 1;
    var eye = function (x, y, tipX, tipY) {
      var ex = x + (tipX - x) * reach, ey = y + (tipY - y) * reach;
      return '<path d="M' + x + ' ' + y + 'L' + r(ex) + ' ' + r(ey) + '" stroke="#b08b5e" stroke-width="2" stroke-linecap="round"/><circle cx="' + r(ex) + '" cy="' + r(ey) + '" r="2" fill="#3b2a1b"/>';
    };
    return '<g class="snail snail-' + c.mode + '"' + (c.dir < 0 ? ' transform="scale(-1 1)"' : '') + '>' +
      '<path d="M-21 0Q-21 -7 -11 -7L10 -7Q14 -7 15 -13Q16 -19 20 -18Q24 -17 23 -9Q22 0 14 0Z" fill="#ecd2ad" stroke="#b08b5e" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<g class="stalks">' + eye(18, -17, 16, -29) + eye(21, -17, 25, -28) + '</g>' +
      shell(-17) + '</g>';
  }
  // How high the soil's wavy top is at a given spot, so the snail sits on it and not in it or above it.
  function soilTop(x) {
    var t = (x - 30) / 120;
    return t <= 1 ? SOIL_Y - 18 * t * (1 - t) : SOIL_Y + 18 * (t - 1) * (2 - t);
  }
  function creaturePlace(world) {
    var x = 62 + world.creature.x * 176;
    return { x: r(x), y: r(soilTop(x) + 0.5) };
  }

  // Drops on the inside of the glass: more of them the wetter the jar is.
  function dew(world) {
    var n = Math.round(world.moisture / 100 * DEW.length), out = '';
    for (var i = 0; i < n; i++) out += '<ellipse cx="' + DEW[i][0] + '" cy="' + DEW[i][1] + '" rx="2.4" ry="3.2" fill="#d3ebf1" stroke="#7fb1bd" stroke-width="0.8"/>';
    return out;
  }

  // The whole picture. The page draws this once, then swaps the inside of each layer as the world changes.
  function scene(world) {
    var at = creaturePlace(world);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" role="img" aria-labelledby="jar-title">' +
      '<title id="jar-title">A glass jar with soil, a fern and a snail</title>' +
      '<defs><clipPath id="in-jar"><path d="' + JAR + '"/></clipPath>' +
      '<linearGradient id="air" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6fcf9"/><stop offset="1" stop-color="#dff0e8"/></linearGradient></defs>' +
      '<ellipse cx="150" cy="378" rx="112" ry="9" fill="#000000" fill-opacity="0.12"/>' +
      '<path d="' + JAR + '" fill="url(#air)"/>' +
      '<g clip-path="url(#in-jar)">' +
      '<g id="layer-soil">' + soil(world) + '</g>' +
      '<g id="layer-plant">' + plant(world) + '</g>' +
      '<g id="layer-creature" transform="translate(' + at.x + ' ' + at.y + ')" style="transform:translate(' + at.x + 'px,' + at.y + 'px)">' + creature(world) + '</g>' +
      '<g id="layer-dew">' + dew(world) + '</g>' +
      '<g id="layer-mist"></g>' +
      '</g>' +
      '<path d="' + JAR + '" fill="none" stroke="#8fb3aa" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M54 140L54 300" stroke="#ffffff" stroke-opacity="0.75" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M66 118Q58 124 56 132" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="80" y="14" width="140" height="34" rx="8" fill="#cda873" stroke="#97754a" stroke-width="2"/>' +
      '<g stroke="#97754a" stroke-width="1.5" stroke-linecap="round"><path d="M98 24L108 24"/><path d="M150 36L163 36"/><path d="M186 23L196 23"/><path d="M120 38L127 38"/></g>' +
      '</svg>';
  }

  var api = { scene: scene, soil: soil, plant: plant, creature: creature, creaturePlace: creaturePlace, dew: dew };
  root.TerrariumDraw = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : this);
