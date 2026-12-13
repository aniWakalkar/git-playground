/** git status, add, restore, diff */
import { changedFiles, fileNames, findFile, putFile, unstage } from '../core/files.js';
import { aheadBehind, headCommit, isDetached } from '../core/history.js';
import { hasFlag } from '../core/parser.js';
import { at, fail, flyFile, print, step } from '../core/steps.js';
import { danger, highlight, plural, success } from '../core/text.js';

function upstreamStatus(repo) {
  const upstream = repo.upstreams[repo.head.branch];
  if (!upstream) return [];

  const remoteCommit = repo.trackingRefs[upstream];
  if (!remoteCommit) {
    return [
      `Your branch is based on '${upstream}', but the upstream is gone.\n  (use "git branch --unset-upstream" to fixup)`,
    ];
  }
  const { ahead, behind } = aheadBehind(repo, headCommit(repo), remoteCommit);
  if (ahead && behind) {
    return [
      `Your branch and '${upstream}' have diverged,\nand have ${ahead} and ${behind} different commits each, respectively.\n  (use "git pull" to merge the remote branch into yours)`,
    ];
  }
  if (ahead) {
    return [
      `Your branch is ahead of '${upstream}' by ${plural(ahead, 'commit')}.\n  (use "git push" to publish your local commits)`,
    ];
  }
  if (behind) {
    return [
      `Your branch is behind '${upstream}' by ${plural(behind, 'commit')}, and can be fast-forwarded.\n  (use "git pull" to update your local branch)`,
    ];
  }
  return [`Your branch is up to date with '${upstream}'.`];
}

export function status(repo) {
  const { detachedAt, detachedFrom, branch } = repo.head;
  const modified = repo.workingFiles.filter((file) => file.status === 'M');
  const untracked = repo.workingFiles.filter((file) => file.status === 'U');

  const lines = isDetached(repo)
    ? [danger(`HEAD detached ${detachedAt === detachedFrom ? 'at' : 'from'} ${detachedFrom}`)]
    : [`On branch ${branch}`, ...upstreamStatus(repo)];

  if (repo.stagedFiles.length) {
    lines.push(
      '\nChanges to be committed:',
      ...repo.stagedFiles.map((file) =>
        success(`\t${file.status === 'A' ? 'new file:' : 'modified:'}   ${file.name}`),
      ),
    );
  }
  if (modified.length) {
    lines.push(
      '\nChanges not staged for commit:\n  (use "git add <file>..." to update what will be committed)',
      ...modified.map((file) => danger(`\tmodified:   ${file.name}`)),
    );
  }
  if (untracked.length) {
    lines.push(
      '\nUntracked files:\n  (use "git add <file>..." to include in what will be committed)',
      ...untracked.map((file) => danger(`\t${file.name}`)),
    );
  }
  if (!changedFiles(repo).length) lines.push('\nnothing to commit, working tree clean');

  return [print(lines, { pulse: ['working', 'staging'], focus: () => [headCommit(repo)] })];
}

export function add(repo, args) {
  const names = args.positional;
  const addAll = names.includes('.') || names.includes('*') || hasFlag(args, '-A', '--all');
  if (!names.length && !addAll) {
    return [
      fail(
        "Nothing specified, nothing added.\nhint: Maybe you wanted to say 'git add .'?",
        'git add .',
      ),
    ];
  }
  if (!addAll) {
    const known = [...repo.trackedFiles, ...fileNames(changedFiles(repo))];
    const missing = names.find((name) => !known.includes(name));
    if (missing) return [fail(`fatal: pathspec '${missing}' did not match any files`)];
  }

  const picked = repo.workingFiles.filter((file) => addAll || names.includes(file.name));
  if (!picked.length) return [print(null, { pulse: ['working'] })];

  const isNew = (file) =>
    file.status === 'U' || findFile(repo.stagedFiles, file.name)?.status === 'A';
  const staged = picked.map((file) => ({ name: file.name, status: isNew(file) ? 'A' : 'M' }));

  return [
    step(
      () => {
        repo.workingFiles = repo.workingFiles.filter((file) => !picked.includes(file));
        for (const file of staged) putFile(repo.stagedFiles, file.name, file.status);
      },
      {
        flights: () =>
          staged.map((file) =>
            flyFile(file, at.file('working', file.name), at.file('staging', file.name)),
          ),
        pulse: ['staging'],
      },
    ),
  ];
}

/** Steps that move staged files back to the working folder. */
export function unstageSteps(repo, files, extras = {}) {
  if (!files.length) return [print(null)];
  return [
    step(() => unstage(repo, files), {
      flights: () =>
        files.map((file) =>
          flyFile({ ...file }, at.file('staging', file.name), at.file('working', file.name)),
        ),
      pulse: ['working'],
      ...extras,
    }),
  ];
}

export function restore(repo, args) {
  const names = args.positional;
  if (!names.length) return [fail('fatal: you must specify path(s) to restore')];
  const matches = (file) => names.includes('.') || names.includes(file.name);

  if (hasFlag(args, '--staged', '-S')) {
    return unstageSteps(repo, repo.stagedFiles.filter(matches));
  }

  const known = [...repo.trackedFiles, ...fileNames(repo.workingFiles)];
  const missing = names.find((name) => name !== '.' && !known.includes(name));
  if (missing) {
    return [fail(`error: pathspec '${missing}' did not match any file(s) known to git`)];
  }

  const picked = repo.workingFiles.filter((file) => file.status === 'M' && matches(file));
  if (!picked.length) return [print(null)];
  return [
    step(
      () => {
        repo.workingFiles = repo.workingFiles.filter((file) => !picked.includes(file));
      },
      { pulse: ['working'] },
    ),
  ];
}

export function diff(repo, args) {
  const staged = hasFlag(args, '--staged', '--cached');
  const files = staged
    ? repo.stagedFiles
    : repo.workingFiles.filter((file) => file.status === 'M');
  const lines = files.flatMap(({ name }) => [
    highlight(`diff --git a/${name} b/${name}`),
    `--- a/${name}\n+++ b/${name}\n@@ -1,3 +1,3 @@`,
    danger('-  old line'),
    success('+  new line'),
  ]);
  return [print(lines, { pulse: [staged ? 'staging' : 'working'] })];
}
