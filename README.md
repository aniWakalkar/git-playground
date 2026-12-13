# Git Playground 

**Live demo:** https://aniwakalkar.github.io/git-playground/

**Live demo:** https://git-playground-8aj8.onrender.com/

Type git commands in a terminal and watch what they do: files move between the
working folder, the staging area and the stash, and commits travel between your
computer and the server. Nothing here touches a real repository.

Built with React, Vite, Tailwind CSS and Zustand.

## Start

```bash
npm install
npm run dev      # development, prints the address to open
npm run build    # production files in dist/
```

Needs Node.js 22 or newer.

## Supported commands

The playground supports **21 git commands** and 8 helper commands. Type `help` in
the terminal to see them there.

| #   | Command           | What you can use                                                          |
| --- | ----------------- | ------------------------------------------------------------------------- |
| 1   | `git status`      |                                                                           |
| 2   | `git add`         | `.`, `<file>`, `-A`                                                       |
| 3   | `git commit`      | `-m "msg"`, `-am "msg"`, `--amend`, `<file>`                              |
| 4   | `git diff`        | `--staged`                                                                |
| 5   | `git restore`     | `<file>`, `--staged <file>`                                               |
| 6   | `git reset`       | `--soft`, `--hard`, `HEAD~1`, `<file>`                                    |
| 7   | `git revert`      | `<commit>`                                                                |
| 8   | `git log`         | `--oneline`, `--graph`, `--all`, `-n 5`, `<branch>`                       |
| 9   | `git branch`      | `<name>`, `-d`, `-D`, `-m`, `-a`, `-vv`, `-u origin/<name>`               |
| 10  | `git checkout`    | `<branch>`, `-b <name>`, `<commit>`, `-`, `-- <file>`                     |
| 11  | `git switch`      | `<branch>`, `-c <name>`, `--detach <commit>`, `-`                         |
| 12  | `git merge`       | `<branch>`                                                                |
| 13  | `git rebase`      | `<branch>`, `-i <base>` with pick, reword, squash, fixup and drop         |
| 14  | `git cherry-pick` | `<commit>`, several commits, `A..B`                                       |
| 15  | `git stash`       | `push`, `list`, `show`, `apply`, `pop`, `drop`, `clear`, `-m`, `-u`, `<file>` |
| 16  | `git fetch`       | `<remote>`, `<remote> <branch>`, `--all`                                  |
| 17  | `git pull`        | `<remote> <branch>`, `--rebase`                                           |
| 18  | `git push`        | `<remote> <branch>`, `-u`, `--force`, `HEAD:<name>`                       |
| 19  | `git remote`      | `-v`, `add`, `remove`, `rename`, `show`, `get-url`, `set-url`             |
| 20  | `git init`        | Only prints the message for a folder that already is a repository         |
| 21  | `git clone`       | Only prints the message for a project that is already cloned              |

Helper commands are not part of git. They simulate what happens around it:

| Command                       | What it does                                  |
| ----------------------------- | --------------------------------------------- |
| `touch <file>`                | Creates a new file                            |
| `edit <file>`                 | Changes a file                                |
| `rm <file>`                   | Deletes a new file (U)                        |
| `teammate [<branch>]`         | A teammate pushes a commit to a server branch |
| `teammate -b <name> [<from>]` | A teammate creates a new server branch        |
| `clean-branches`              | Deletes every branch except `master`          |
| `reset-playground`            | Starts again from the beginning               |
| `clear`                       | Clears the terminal                           |
| `help`                        | Lists all commands                            |

## Folders

```
src/
├── engine/       The git simulator. Plain JavaScript: no React, no browser.
│   ├── index.js      runCommand() and the list of all commands
│   ├── commands/     One file per topic: commit, branch, stash, sync, ...
│   └── core/         The repository state and helpers that commands share
├── store/        Application state (Zustand) and the runner that plays a command
├── services/     Loading and saving. The only place that knows about localStorage
├── components/
│   ├── shared/       Reused everywhere: Button, Card, Modal, FileChip, fields, ...
│   ├── toolbar/      The buttons at the top
│   ├── terminal/     Command input and output
│   ├── files/        Working folder, staging area, stash shelf
│   ├── graph/        The two commit trees
│   └── dialogs/      The popups
├── hooks/        Animation hooks
├── lib/          Tree layout and screen positions
├── config.js     Animation speed and limits
└── index.css     All colours and fonts
```

## How a command runs

```
CommandInput  →  store.run()  →  commandRunner  →  engine.runCommand()
                                       │                   │
   components  ←  store.repo  ←  plays the steps  ←  list of steps
                                       │
                               sessionService.saveSession()
```

1. `runCommand(repo, 'git push')` returns a list of **steps**. A step can change
   the repository, print text, highlight commits and let things fly.
2. The runner plays the steps one by one and puts each result in the store.
3. The components draw whatever is in the store.
4. When the command is finished, the session is saved.

## Saved data

Everything survives a refresh: the repository, the terminal text and the command
history. It is stored in `localStorage` under `git-playground:session`.

A command is saved when it is finished. If you refresh in the middle of an
animation, that command counts as not run.

To start again from the beginning, type `reset-playground` in the terminal.

## Connect an API

Change only `src/services/sessionService.js`. Both functions are already async:

```js
export async function loadSession() {
  const response = await fetch('/api/session');
  return response.ok ? response.json() : null;
}

export async function saveSession(session) {
  await fetch('/api/session', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(session),
  });
}
```

A session is plain JSON:

| Field     | Content                                                        |
| --------- | -------------------------------------------------------------- |
| `repo`    | Commits, branches, remotes, files and stashes (`core/repo.js`) |
| `entries` | What the terminal shows                                        |
| `history` | Every command: `{ command, source, createdAt }`                |

`source` is `terminal` for typed commands and `button` for everything else.

## Common changes

**Add a git command.** Write a function and list it in `GIT_COMMANDS` in
`src/engine/index.js`. Add a line to `commands/help.js` and to the table above too.

```js
export function tag(repo, args) {
  const [name] = args.positional;
  if (!name) return [fail('fatal: tag name required')];
  return [step(() => { repo.tags[name] = headCommit(repo); }, { output: `Created ${name}` })];
}
```

All options of a step are described in `src/engine/core/steps.js`.

**Add a dialog.** Create it in `components/dialogs/` with the shared `Modal`, list
it in `DialogHost.jsx`, and open it with `await openDialog({ type: 'my-dialog' })`.

**Change the first state.** Edit `createRepo()` in `src/engine/core/repo.js`.

**Change the saved data.** If old saved sessions no longer fit, increase `VERSION`
in `sessionService.js`. Old data is then ignored.

## What is simulated

- Files have a name and a status, but no content. So there are no merge conflicts.
