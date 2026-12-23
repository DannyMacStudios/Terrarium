# template/: the template's own notes
Everything in this folder is about the template itself, not about a project made from it. `node kit/setup.js init` deletes the whole folder in a new project.
- `DECISIONS.md`: decisions about the template (the kit's design).
- `MIGRATE.md`: move an existing project (made from template 0.x, or never from the template) onto the kit, in one pull request.
- `blocks/`: building blocks, proven parts lifted from live apps that a project copies in on request (`blocks/README.md`).
- `fleet.js`, `PROJECTS.json`, `FLEET.md`: one command for every project (status across all of them, and a kit update to all in one session).
- `TOOLS-ON-HAND.md`: the owner's accounts and services, refreshed by the account tune-up.
- `TUNE-UP.md`: the account tune-up log (minutes, billing).
- `test-approaches.js`: sets up a scratch project for every build approach and checks each gets exactly its modules. Run `node template/test-approaches.js` after changing the kit.
