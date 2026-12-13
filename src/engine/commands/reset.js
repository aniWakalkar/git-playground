/** git reset */
import { fileNames, putFile, unstage } from '../core/files.js';
import { commitsNotIn, headCommit, resolveRef } from '../core/history.js';
import { moveHead } from '../core/mutations.js';
import { hasFlag } from '../core/parser.js';
import { fail, step } from '../core/steps.js';
import { unstageSteps } from './files.js';

const unstagedList = (names) =>
  `Unstaged changes after reset:\n${names.map((name) => `M\t${name}`).join('\n')}`;

/** What happens to the changes of the undone commits. */
const APPLY_MODE = {
  /** Keeps them in the staging area. */
  soft(repo, names) {
    for (const name of names) putFile(repo.stagedFiles, name, 'M');
  },
  /** Keeps them in the working folder. */
  mixed(repo, names) {
    unstage(repo, repo.stagedFiles);
    for (const name of names) putFile(repo.workingFiles, name, 'M');
  },
  /** Throws them away. Only new files survive. */
  hard(repo) {
    unstage(
      repo,
      repo.stagedFiles.filter((file) => file.status === 'A'),
    );
    repo.stagedFiles = [];
    repo.workingFiles = repo.workingFiles.filter((file) => file.status === 'U');
  },
};

export function reset(repo, args) {
  const mode = hasFlag(args, '--hard') ? 'hard' : hasFlag(args, '--soft') ? 'soft' : 'mixed';
  const [revision = 'HEAD'] = args.positional;
  const target = resolveRef(repo, revision);

  // "git reset <file>" and "git reset HEAD <file>" only unstage those files.
  const paths = target ? args.positional.slice(1) : args.positional;
  const known = ['.', ...repo.trackedFiles, ...fileNames(repo.stagedFiles)];
  if (paths.length && paths.every((name) => known.includes(name))) {
    return resetFiles(repo, paths, mode);
  }
  if (!target) {
    return [
      fail(
        `fatal: ambiguous argument '${revision}': unknown revision or path not in the working tree.`,
      ),
    ];
  }
  if (!args.positional.length && mode === 'mixed' && repo.stagedFiles.length) {
    return unstageSteps(repo, repo.stagedFiles);
  }

  const undone = commitsNotIn(repo, headCommit(repo), target);
  const names = [...new Set(undone.flatMap((id) => repo.commits[id].files))];

  let output = null;
  if (mode === 'hard') output = `HEAD is now at ${target} ${repo.commits[target].message}`;
  if (mode === 'mixed' && names.length) output = unstagedList(names);

  return [
    step(
      () => {
        moveHead(repo, target);
        APPLY_MODE[mode](repo, names);
      },
      { output, focus: () => [target], pulse: [mode === 'soft' ? 'staging' : 'working'] },
    ),
  ];
}

function resetFiles(repo, paths, mode) {
  if (mode !== 'mixed') return [fail(`fatal: Cannot do ${mode} reset with paths.`)];
  const picked = repo.stagedFiles.filter(
    (file) => paths.includes('.') || paths.includes(file.name),
  );
  const modified = fileNames(picked.filter((file) => file.status === 'M'));
  return unstageSteps(repo, picked, {
    output: modified.length ? unstagedList(modified) : null,
  });
}
