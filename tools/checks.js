// This project's own checks. `node kit/check.js` runs these after the kit's shared checks.
// Belongs to the project: kit updates never touch it. Each step is [name, command, [arguments]].
// 📘 A check is a command that exits with 0 when all is well. Add one for each rule in RULES.md you can test.
module.exports = [
  ['The world keeps its rules (soil, fern, snail, catching up, saving, drawing, no internet)', 'node', ['--test', 'game/world.test.js']],
  ['The page starts, paints, mists, saves and comes back (stand-in browser)', 'node', ['--test', 'game/app.test.js']],
  ['The scorecard can be measured', 'node', ['tools/scorecard.js']],
];
