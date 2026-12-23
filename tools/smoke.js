// This project's app test (a "smoke test"): the pages that must open, and what each must show.
// `node kit/check.js` runs it before every merge, and the live look runs the same list against the live
// address after every merge (kit/guides/proof.md). Belongs to the project: kit updates never touch it.
// Say how to run the app on a computer with ONE of:
//   serve: 'public'               a folder of plain files (use '.' when index.html sits at the top)
//   start: ['node', 'server.js']  a command that starts the app's own server on the PORT it is given
// Then one line per page. `expect` is a word or a list of words that must be on the page: pick ones that
// only appear when the page really works (the app's name, a button's label), never a word from an error page.
module.exports = {
  serve: '',
  // start: ['node', 'server.js'], port: 4173,
  pages: [
    // { name: 'Home screen opens', path: '/', expect: ['<the app name>', '<the main button>'] },
  ],
};
