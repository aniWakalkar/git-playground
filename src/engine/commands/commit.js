/** git commit, cherry-pick, revert */
import { changedFiles, conflictingFiles, fileNames } from '../core/files.js';
import {
  ancestors,
  commitsNotIn,
  headCommit,
  headDescription,
  headLabel,
  oldestFirst,
  resolveRef,
} from '../core/history.js';
import { createCommit, moveHead, nextCommitId, trackFiles } from '../core/mutations.js';
import { getValue, hasFlag } from '../core/parser.js';
import { at, fail, flyCopy, flyFile, print, step } from '../core/steps.js';
import { plural } from '../core/text.js';

const EXAMPLE = 'git commit -m "first message"';

const summary = (repo, id, message, fileCount) =>
  `[${headLabel(repo)} ${id}] ${message}\n ${plural(fileCount, 'file')} changed`;

export function commit(repo, args) {
  const message = getValue(args, '-m', '-am', '--message');
  const amend = hasFlag(args, '--amend');
  if (message === undefined && !amend) {
    return [
      fail(
        'hint: Waiting for your editor to close the file...\nAborting commit due to empty commit message.\n# use -m "message"',
        EXAMPLE,
      ),
    ];
  }
  if (message === '') return [fail("error: switch `m' requires a value", EXAMPLE)];

  const paths = args.positional;
  const known = [...repo.trackedFiles, ...fileNames(repo.stagedFiles)];
  const missing = paths.find((name) => name !== '.' && !known.includes(name));
  if (missing) {
    return [fail(`error: pathspec '${missing}' did not match any file(s) known to git`)];
  }

  const commitAll = hasFlag(args, '-a', '--all') || '-am' in args.values;
  const picked = pickFiles(repo, paths, commitAll);
  if (amend) return amendLastCommit(repo, message, picked);
  if (!picked.names.length) return [nothingToCommit(repo)];

  const id = nextCommitId(repo);
  return [
    step(
      () => {
        createCommit(repo, { id, parents: [headCommit(repo)], message, files: picked.names });
        moveHead(repo, id);
        picked.take();
      },
      {
        output: summary(repo, id, message, picked.names.length),
        flights: () => picked.flightsTo(id),
        focus: () => [id],
        pulse: ['local'],
      },
    ),
  ];
}

/**
 * Chooses the files of a commit. Normally that is the staging area.
 * With -a it also takes modified files, and with paths only those files.
 */
function pickFiles(repo, paths, commitAll) {
  const matches = (file) => paths.includes('.') || paths.includes(file.name);
  const modified = repo.workingFiles.filter((file) => file.status === 'M');

  let fromStaging = [...repo.stagedFiles];
  let fromWorking = commitAll ? modified : [];
  if (paths.length) {
    fromStaging = fromStaging.filter(matches);
    fromWorking = modified.filter(matches);
  }
  const names = [...new Set(fileNames([...fromStaging, ...fromWorking]))];

  return {
    names,
    take() {
      repo.stagedFiles = repo.stagedFiles.filter((file) => !fromStaging.includes(file));
      repo.workingFiles = repo.workingFiles.filter((file) => !fromWorking.includes(file));
      trackFiles(repo, names);
    },
    flightsTo(commitId) {
      const fly = (zone) => (file) =>
        flyFile({ ...file }, at.file(zone, file.name), at.commit('local', commitId));
      return [...fromStaging.map(fly('staging')), ...fromWorking.map(fly('working'))];
    },
  };
}

function nothingToCommit(repo) {
  const where = `On ${headDescription(repo)}`;
  if (!changedFiles(repo).length) {
    return fail(`${where}\nnothing to commit, working tree clean`);
  }
  const list = repo.workingFiles.map(
    ({ name, status }) => `\t${status === 'U' ? 'untracked: ' : 'modified:  '} ${name}`,
  );
  return fail(
    `${where}\nChanges not staged for commit:\n${list.join('\n')}\n\nno changes added to commit (use "git add" and/or "git commit -a")`,
    'git add .',
  );
}

function amendLastCommit(repo, newMessage, picked) {
  const last = repo.commits[headCommit(repo)];
  const id = nextCommitId(repo);
  const message = newMessage || last.message;
  return [
    step(
      () => {
        createCommit(repo, {
          id,
          message,
          parents: [...last.parents],
          lane: last.lane,
          files: [...new Set([...last.files, ...picked.names])],
        });
        moveHead(repo, id);
        picked.take();
      },
      {
        output: `[${headLabel(repo)} ${id}] ${message}`,
        flights: () => picked.flightsTo(id),
        focus: () => [id],
      },
    ),
  ];
}

/** Turns "C3", "C2..C5" or a branch name into commit ids. Null when unknown. */
function resolveCommits(repo, revision) {
  if (!revision.includes('..')) {
    const id = resolveRef(repo, revision);
    return id && [id];
  }
  const [from, to] = revision.split('..');
  const start = resolveRef(repo, from);
  const end = resolveRef(repo, to || 'HEAD');
  return start && end && oldestFirst(repo, commitsNotIn(repo, end, start));
}

function badRevision(repo, revision) {
  const isOnServerOnly = repo.commits[revision]?.isLocal === false;
  if (!isOnServerOnly) return fail(`fatal: bad revision '${revision}'`);
  return fail(
    `fatal: bad revision '${revision}'\n# ${revision} exists only on the server. Run git fetch first.`,
    'git fetch',
  );
}

export function cherryPick(repo, args) {
  if (hasFlag(args, '--abort', '--continue', '--skip')) {
    return [fail('error: no cherry-pick or revert in progress\nfatal: cherry-pick failed')];
  }
  if (!args.positional.length) {
    return [fail('usage: git cherry-pick [<options>] <commit-ish>...')];
  }

  const sourceIds = [];
  for (const revision of args.positional) {
    const ids = resolveCommits(repo, revision);
    if (!ids) return [badRevision(repo, revision)];
    sourceIds.push(...ids);
  }
  if (conflictingFiles(repo, sourceIds).length) {
    return [
      fail(
        'error: your local changes would be overwritten by cherry-pick.\nhint: commit your changes or stash them to proceed.\nfatal: cherry-pick failed',
        'git stash',
      ),
    ];
  }

  // A copy of a commit counts as the same change.
  const originalOf = (id) => repo.commits[id].copiedFrom ?? id;
  const applied = new Set([...ancestors(repo, headCommit(repo))].map(originalOf));

  const steps = [];
  for (const sourceId of sourceIds) {
    if (repo.commits[sourceId].parents.length > 1) {
      const message = `error: commit ${sourceId} is a merge but no -m option was given.`;
      return [...steps, fail(`${message}\nfatal: cherry-pick failed`)];
    }
    if (applied.has(originalOf(sourceId))) {
      const message = `On ${headDescription(repo)}\nYou are currently cherry-picking commit ${sourceId}.\n\nThe previous cherry-pick is now empty, possibly due to conflict resolution.\n# ${sourceId} is already part of ${headLabel(repo)}, so there is nothing to copy.`;
      return [...steps, fail(message)];
    }
    steps.push(copyToHead(repo, sourceId));
  }
  return steps;
}

function copyToHead(repo, sourceId) {
  const { message, files } = repo.commits[sourceId];
  const id = nextCommitId(repo);
  return step(
    () => {
      createCommit(repo, {
        id,
        parents: [headCommit(repo)],
        message,
        files,
        copiedFrom: sourceId,
      });
      moveHead(repo, id);
      trackFiles(repo, files);
    },
    {
      output: summary(repo, id, message, files.length),
      flights: () => [flyCopy(sourceId, id)],
      focus: () => [sourceId, id],
      pulse: ['local'],
    },
  );
}

export function revert(repo, args) {
  const [revision = 'HEAD'] = args.positional;
  const targetId = resolveRef(repo, revision);
  if (!targetId) return [fail(`fatal: bad revision '${revision}'`)];

  const target = repo.commits[targetId];
  if (target.parents.length > 1) {
    return [
      fail(
        `error: commit ${targetId} is a merge but no -m option was given.\nfatal: revert failed`,
      ),
    ];
  }
  const id = nextCommitId(repo);
  const message = `Revert "${target.message}"`;
  return [
    step(
      () => {
        createCommit(repo, { id, parents: [headCommit(repo)], message, files: target.files });
        moveHead(repo, id);
      },
      {
        output: summary(repo, id, message, target.files.length),
        focus: () => [targetId, id],
      },
    ),
  ];
}
