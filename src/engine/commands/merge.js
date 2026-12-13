/** git merge */
import { conflictingFiles } from '../core/files.js';
import {
  ancestors,
  commitsNotIn,
  currentUpstream,
  headCommit,
  headLabel,
  isAncestor,
  mergeBase,
  resolveRef,
} from '../core/history.js';
import { createCommit, moveHead, nextCommitId } from '../core/mutations.js';
import { hasFlag } from '../core/parser.js';
import { fail, print, step } from '../core/steps.js';

export function merge(repo, args) {
  if (hasFlag(args, '--abort', '--continue')) {
    return [fail('fatal: There is no merge to abort (MERGE_HEAD missing).')];
  }
  const target = args.positional[0] ?? currentUpstream(repo);
  if (!target) return [fail('fatal: No remote for the current branch.', 'git merge development')];
  return mergeInto(repo, target);
}

/** Merges `target` into the current branch. Also used by git pull. */
export function mergeInto(repo, target) {
  const theirs = resolveRef(repo, target);
  const ours = headCommit(repo);
  if (!theirs) return [fail(`merge: ${target} - not something we can merge`)];
  if (ancestors(repo, ours).has(theirs)) {
    return [print('Already up to date.', { focus: () => [ours] })];
  }

  const incoming = commitsNotIn(repo, theirs, ours);
  const conflicts = conflictingFiles(repo, incoming);
  if (conflicts.length) {
    return [
      fail(
        `error: Your local changes to the following files would be overwritten by merge:\n\t${conflicts.join('\n\t')}\nPlease commit your changes or stash them before you merge.\nAborting`,
        'git stash',
      ),
    ];
  }
  const files = [...new Set(incoming.flatMap((id) => repo.commits[id].files))];
  const changes = files.map((name) => ` ${name} | 1 +`).join('\n');

  if (isAncestor(repo, ours, theirs)) {
    return [
      step(() => moveHead(repo, theirs), {
        output: `Updating ${ours}..${theirs}\nFast-forward\n${changes}`,
        focus: () => [theirs],
        pulse: ['local'],
      }),
    ];
  }

  const base = mergeBase(repo, ours, theirs);
  const id = nextCommitId(repo);
  return [
    print(null, { focus: () => [base, ours, theirs] }),
    step(
      () => {
        createCommit(repo, {
          id,
          parents: [ours, theirs],
          message: `Merge ${target} into ${headLabel(repo)}`,
        });
        moveHead(repo, id);
      },
      {
        output: `Merge made by the 'ort' strategy.\n${changes}`,
        focus: () => [id],
        pulse: ['local'],
      },
    ),
  ];
}
