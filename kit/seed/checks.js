// This project's own checks. `node kit/check.js` runs these after the kit's shared checks.
// Belongs to the project: kit updates never touch it. Each step is [name, command, [arguments]].
// 📘 A check is a command that exits with 0 when all is well. Add one for each rule in RULES.md you can test.
module.exports = [
  // ['Build', 'npm', ['run', 'build']],
  // ['Unit tests', 'npm', ['test', '--silent']],
  // ['Python tests', 'python', ['-m', 'pytest', '-q']],
];
