/** The text of the "help" command. Update it when you add a command. */
export const HELP = `Supported commands
  git status                       git diff [--staged]
  git add . | <file>               git restore [--staged] <file>
  git commit -m "msg" [<file>] [-a] [--amend]
  git log [--oneline] [--graph] [--all] [-n N] [<branch>]
  git branch [name] [-d|-D name] [-m new] [-a] [-vv] [-u origin/x]
  git checkout [-b] <branch|commit>   git checkout -   git switch [-c] <branch>
  git switch --detach <commit>     (detached HEAD)
  git merge <branch>               git rebase <branch>
  git rebase -i <base>             e.g. git rebase -i HEAD~3
  git cherry-pick <commit> [...]   git cherry-pick A..B
  git fetch [<remote>] [--all]     git pull [<remote> <branch>] [--rebase]
  git push [-u] [<remote> <branch>] [--force]   git push origin HEAD:<name>
  git remote [-v]                  git remote add <name> <url>
  git remote remove|rename|show|get-url|set-url
  git stash [-m "msg"] [-u]        git stash list | show | clear
  git stash push <file> [-m "msg"] stash only that file
  git stash apply|pop|drop [stash@{n}]
  git reset [--soft|--hard] HEAD~1 git reset <file>
  git revert <commit>

Helpers (not git)
  touch <file>                  create a new file
  edit <file>                   pretend you changed a file in your editor
  rm <file>                     delete a new file that git does not track yet
  teammate [branch]             a teammate pushes a commit to that server branch
  teammate -b <name> [<from>]   a teammate creates a new branch on the server
  clean-branches                delete every branch except master
  reset-playground              start again from the beginning
  clear                         clear this terminal`;
