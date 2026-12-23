// This project's app test (a "smoke test"): the pages that must open, and what each must show.
// `node kit/check.js` runs it before every merge, and the live look runs the same list against the live
// address after every merge (kit/guides/proof.md). Belongs to the project: kit updates never touch it.
// The game is plain files with index.html at the top of the repo, which is also what GitHub Pages serves.
module.exports = {
  serve: '.',
  pages: [
    { name: 'The jar page opens', path: '/', expect: ['<title>Terrarium</title>', 'Mist the jar', 'saved only on this device'] },
    { name: 'The world rules load', path: '/game/world.js', expect: ['TerrariumWorld', 'The snail tucks into its shell'] },
    { name: 'The drawing code loads', path: '/game/draw.js', expect: ['TerrariumDraw', 'layer-creature'] },
    { name: 'The page glue loads', path: '/game/app.js', expect: ['You misted the jar.'] },
    { name: 'The styles load', path: '/game/style.css', expect: ['#layer-creature'] },
  ],
};
