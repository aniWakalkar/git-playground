/** git rebase and git rebase -i */
import { hasUncommittedChanges } from '../core/files.js';
import {
  ancestors,
  commitsToReplay,
  currentUpstream,
  headCommit,
  headLabel,
  headRef,
  isAncestor,
  resolveRef,
} from '../core/history.js';
import { createCommit, moveHead, nextCommitId } from '../core/mutations.js';
import { hasFlag } from '../core/parser.js';
import { ask, fail, flyCopy, print, step } from '../core/steps.js';
import { highlight, hint } from '../core/text.js';

/** What can be done with a commit in the interactive editor. */
export const REBASE_ACTIONS = ['pick', 'reword', 'squash', 'fixup', 'drop'];

export function rebase(repo, args) {
  if (hasFlag(args, '--continue', '--abort', '--skip')) {
    return [fail('fatal: No rebase in progress?')];
  }
  const interactive = hasFlag(args, '-i', '--interactive');
  const target = args.positional[0] ?? currentUpstream(repo);
  if (!target) {
    const command = interactive ? 'git rebase -i' : 'git rebase';
    return [
      fail(
        `There is no tracking information for the current branch.\nPlease specify which branch you want to rebase against.\n\n    ${command} <branch>\n`,
        interactive ? 'git rebase -i HEAD~2' : 'git rebase development',
      ),
    ];
  }
  return interactive ? rebaseInteractively(repo, target) : rebaseOnto(repo, target);
}

const success = (repo) => `Successfully rebased and updated ${headRef(repo)}.`;

const uncommittedChangesError = () =>
  fail(
    'error: cannot rebase: You have unstaged changes.\nerror: Please commit or stash them.',
    'git stash',
  );

/** The id of a copied commit: C3 becomes C3', then C3''. */
function copyId(repo, id, usedIds) {
  let copy = `${id}'`;
  while (repo.commits[copy] || usedIds.includes(copy)) copy += "'";
  return copy;
}

function copyStep(repo, { sourceId, id, parent, message }) {
  const source = repo.commits[sourceId];
  return step(
    () => {
      createCommit(repo, {
        id,
        parents: [parent],
        message: message ?? source.message,
        lane: source.lane,
        files: source.files,
        copiedFrom: sourceId,
      });
      repo.pendingCommits.push(id);
    },
    { flights: () => [flyCopy(sourceId, id)], focus: () => [id] },
  );
}

function finishStep(repo, tip, extras = {}) {
  return step(
    () => {
      moveHead(repo, tip);
      repo.pendingCommits = [];
    },
    { output: success(repo), focus: () => [tip], ...extras },
  );
}

/** Replays the current branch on top of `target`. Also used by git pull --rebase. */
export function rebaseOnto(repo, target) {
  const base = resolveRef(repo, target);
  const head = headCommit(repo);
  if (!base) return [fail(`fatal: invalid upstream '${target}'`)];
  if (ancestors(repo, head).has(base)) {
    return [print(`Current branch ${headLabel(repo)} is up to date.`, { focus: () => [head] })];
  }
  if (hasUncommittedChanges(repo)) return [uncommittedChangesError()];
  if (isAncestor(repo, head, base)) return [finishStep(repo, base)];

  const replayed = commitsToReplay(repo, base);
  const steps = [print(null, { focus: () => replayed })];
  const copies = [];
  let tip = base;
  for (const sourceId of replayed) {
    const id = copyId(repo, sourceId, copies);
    steps.push(copyStep(repo, { sourceId, id, parent: tip }));
    copies.push(id);
    tip = id;
  }
  return [...steps, finishStep(repo, tip)];
}

function rebaseInteractively(repo, target) {
  const base = resolveRef(repo, target);
  if (!base) return [fail(`fatal: invalid upstream '${target}'`)];
  if (hasUncommittedChanges(repo)) return [uncommittedChangesError()];

  const ids = commitsToReplay(repo, base);
  if (!ids.length) {
    return [print(`${success(repo)}\n# nothing to rebase: no commits after ${base}`)];
  }
  const commits = ids.map((id) => ({ id, message: repo.commits[id].message }));
  return [
    print('hint: Waiting for your editor to close the file...', { focus: () => ids }),
    ask({ type: 'rebase', target, base, commits }, (todo) => {
      if (!todo) return [print([hint('# editor closed: rebase cancelled, nothing changed')])];
      return [print(todo.map((item) => describe(repo, item))), ...runTodo(repo, todo, base)];
    }),
  ];
}

function describe(repo, { action, id, message }) {
  const shown = action === 'reword' ? message : repo.commits[id].message;
  return highlight(`${action.padEnd(6)} ${id} ${shown}`);
}

/** todo: [{ id, action, message }], oldest commit first. */
function runTodo(repo, todo, base) {
  const isMelted = (item) => item.action === 'squash' || item.action === 'fixup';
  const first = todo.find((item) => item.action !== 'drop');
  if (first && isMelted(first)) {
    return [
      fail(
        `error: cannot '${first.action}' without a previous commit\nYou can fix this with 'git rebase --edit-todo' and then run 'git rebase --continue'.\n# (nothing was changed — run git rebase -i again)`,
      ),
    ];
  }

  const steps = [];
  const created = [];
  let tip = base;
  // Commits before the first change keep their id, like in real git.
  let hasChanged = false;

  for (const item of todo) {
    const commit = repo.commits[item.id];
    if (item.action === 'drop') {
      steps.push(print(null, { focus: () => [item.id] }));
      hasChanged = true;
    } else if (isMelted(item)) {
      const id = nextCommitId(repo);
      steps.push(
        meltStep(repo, { id, into: tip, item, replacesCopy: created.includes(tip) }),
      );
      created.push(id);
      tip = id;
      hasChanged = true;
    } else if (!hasChanged && item.action === 'pick' && commit.parents[0] === tip) {
      steps.push(print(null, { focus: () => [item.id] }));
      tip = item.id;
    } else {
      const id = copyId(repo, item.id, created);
      const message = item.action === 'reword' ? item.message.trim() || undefined : undefined;
      steps.push(copyStep(repo, { sourceId: item.id, id, parent: tip, message }));
      created.push(id);
      tip = id;
      hasChanged = true;
    }
  }
  return [...steps, finishStep(repo, tip, { pulse: ['local'] })];
}

/** Squash or fixup: one new commit replaces the previous commit and this one. */
function meltStep(repo, { id, into, item, replacesCopy }) {
  return step(
    () => {
      const previous = repo.commits[into];
      const commit = repo.commits[item.id];
      createCommit(repo, {
        id,
        parents: [...previous.parents],
        message:
          item.action === 'squash' ? `${previous.message} + ${commit.message}` : previous.message,
        lane: previous.lane,
        files: [...new Set([...previous.files, ...commit.files])],
      });
      if (replacesCopy) {
        delete repo.commits[into];
        repo.pendingCommits = repo.pendingCommits.filter((pending) => pending !== into);
      }
      repo.pendingCommits.push(id);
    },
    { flights: () => [flyCopy(item.id, id)], focus: () => [id] },
  );
}
