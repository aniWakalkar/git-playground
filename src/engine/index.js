/**
 * The git simulator. It knows nothing about React, the DOM or storage.
 * Usage: runCommand(repo, 'git status') returns the steps to play.
 */
import { branch } from './commands/branch.js';
import { checkout, switchBranch } from './commands/checkout.js';
import { cherryPick, commit, revert } from './commands/commit.js';
import { add, diff, restore, status } from './commands/files.js';
import { log } from './commands/log.js';
import { merge } from './commands/merge.js';
import {
  addFile,
  cleanBranches,
  clear,
  editFile,
  help,
  removeFile,
  resetPlayground,
  teammate,
} from './commands/playground.js';
import { rebase } from './commands/rebase.js';
import { remote } from './commands/remote.js';
import { reset } from './commands/reset.js';
import { stash } from './commands/stash.js';
import { fetch, pull, push } from './commands/sync.js';
import { parseArgs, tokenize } from './core/parser.js';
import { fail, print } from './core/steps.js';
import { closestWord } from './core/text.js';

/** To add a git command, write (repo, args) => steps and list it here. */
const GIT_COMMANDS = {
  status,
  add,
  commit,
  branch,
  checkout,
  switch: switchBranch,
  fetch,
  pull,
  push,
  merge,
  rebase,
  'cherry-pick': cherryPick,
  stash,
  log,
  reset,
  revert,
  restore,
  diff,
  remote,
  init: () => [print('Reinitialized existing Git repository in ~/project/.git/')],
  clone: () => [
    fail("fatal: destination path 'project' already exists and is not an empty directory."),
  ],
};

const HELPER_COMMANDS = {
  help,
  clear,
  cls: clear,
  touch: addFile,
  edit: editFile,
  rm: removeFile,
  teammate,
  'clean-branches': cleanBranches,
  'reset-playground': resetPlayground,
};

const find = (commands, name) => (Object.hasOwn(commands, name) ? commands[name] : undefined);

export function runCommand(repo, line) {
  const [program, ...words] = tokenize(line);
  if (!program) return [];

  const helper = find(HELPER_COMMANDS, program.toLowerCase());
  if (helper) return helper(repo, parseArgs(words));

  if (program.toLowerCase() !== 'git') {
    const isTypo = closestWord(program.toLowerCase(), ['git']);
    return [fail(`${program}: command not found`, isTypo && line.trim().replace(program, 'git'))];
  }

  const [name, ...rest] = words;
  if (!name) return [fail('usage: git [--version] [--help] <command> [<args>]')];
  const command = find(GIT_COMMANDS, name);
  if (command) return command(repo, parseArgs(rest));

  const similar = closestWord(name, Object.keys(GIT_COMMANDS));
  const error = `git: '${name}' is not a git command. See 'git --help'.`;
  if (!similar) return [fail(error)];
  return [
    fail(
      `${error}\n\nThe most similar command is\n\t${similar}`,
      line.trim().replace(name, similar),
    ),
  ];
}

export { REBASE_ACTIONS } from './commands/rebase.js';
export { getTeammateOptions, validateBranchName } from './commands/playground.js';
export { joinWords } from './core/parser.js';
export { createRepo } from './core/repo.js';
export { toLines } from './core/text.js';
