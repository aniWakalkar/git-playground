/** git checkout, git switch */
import { fileNames } from '../core/files.js';
import {
  aheadBehind,
  ancestors,
  headCommit,
  isDetached,
  newestFirst,
  reachableFrom,
  resolveRef,
} from '../core/history.js';
import { detachHead, laneOf, switchToBranch } from '../core/mutations.js';
import { getValue, hasFlag, parseArgs } from '../core/parser.js';
import { fail, print, step } from '../core/steps.js';
import { closestWord, plural } from '../core/text.js';
import { restore } from './files.js';

const DETACHED_HELP = `
You are in 'detached HEAD' state. You can look around, make experimental
changes and commit them, and you can discard any commits you make in this
state without impacting any branches by switching back to a branch.

If you want to create a new branch to retain commits you create, you may
do so (now or later) by using -c with the switch command. Example:

  git switch -c <new-branch-name>

Or undo this operation with:

  git switch -

`;

export function checkout(repo, args) {
  const newBranch = getValue(args, '-b', '-B');
  if (newBranch !== undefined) return createAndSwitch(repo, newBranch, args.positional[0]);
  return goTo(repo, args, { allowCommits: true });
}

export function switchBranch(repo, args) {
  const newBranch = getValue(args, '-c', '-C', '-b');
  if (newBranch !== undefined) return createAndSwitch(repo, newBranch, args.positional[0]);
  return goTo(repo, args, { allowCommits: false });
}

function createAndSwitch(repo, name, startPoint) {
  if (!name) return [fail("error: switch `b' requires a value", 'git checkout -b feature-login')];
  if (name in repo.branches) {
    return [fail(`fatal: a branch named '${name}' already exists`, `git checkout ${name}`)];
  }
  const start = startPoint ? resolveRef(repo, startPoint) : headCommit(repo);
  if (!start) {
    return [
      fail(
        `fatal: '${startPoint}' is not a commit and a branch '${name}' cannot be created from it`,
      ),
    ];
  }

  const upstream = repo.trackingRefs[startPoint] ? startPoint : null;
  const tracking = upstream ? `branch '${name}' set up to track '${upstream}'.\n` : '';
  return [
    step(
      () => {
        laneOf(repo, name);
        repo.branches[name] = start;
      },
      { focus: () => [start] },
    ),
    step(
      () => {
        switchToBranch(repo, name);
        if (upstream) repo.upstreams[name] = upstream;
      },
      {
        output: `${leavingWarning(repo)}${tracking}Switched to a new branch '${name}'`,
        focus: () => [start],
        pulse: ['local'],
      },
    ),
  ];
}

function goTo(repo, args, { allowCommits }) {
  const detach = hasFlag(args, '--detach', '-d');
  const names = args.positional;
  let target = names[0] ?? (detach ? 'HEAD' : undefined);
  if (!target) return [fail('fatal: you must specify a branch')];
  if (names.length > 1 || hasFlag(args, '--')) return restore(repo, parseArgs(names));

  if (target === '-') {
    target = repo.head.previous;
    if (!target) {
      return [
        fail("error: pathspec '-' did not match any file(s) known to git\n# no previous branch yet"),
      ];
    }
  }

  if (!detach) {
    if (!isDetached(repo) && target === repo.head.branch) {
      return [print(`Already on '${target}'`, { focus: () => [headCommit(repo)] })];
    }
    if (target in repo.branches) return goToBranch(repo, target);
    const remote = Object.keys(repo.remotes).find((name) => repo.trackingRefs[`${name}/${target}`]);
    if (remote) return createFromRemote(repo, target, `${remote}/${target}`);
  }

  const id = resolveRef(repo, target);
  if (id && !detach && !allowCommits) {
    const kind = repo.trackingRefs[target] ? 'remote branch' : 'commit';
    return [
      fail(
        `fatal: a branch is expected, got ${kind} '${target}'\nhint: If you want to detach HEAD at the commit, try again with the --detach option.`,
        `git switch --detach ${target}`,
      ),
    ];
  }
  if (id) return goToCommit(repo, target, id);

  const knownFiles = ['.', ...repo.trackedFiles, ...fileNames(repo.workingFiles)];
  if (knownFiles.includes(target)) return restore(repo, parseArgs(names));
  return [notFound(repo, target)];
}

function goToBranch(repo, name) {
  return [
    step(() => switchToBranch(repo, name), {
      output: `${leavingWarning(repo)}Switched to branch '${name}'${upstreamLine(repo, name)}`,
      focus: () => [repo.branches[name]],
      pulse: ['local'],
    }),
  ];
}

/** The branch exists only as origin/x, so git creates a local one that tracks it. */
function createFromRemote(repo, name, upstream) {
  const id = repo.trackingRefs[upstream];
  return [
    step(
      () => {
        laneOf(repo, name);
        repo.branches[name] = id;
        repo.upstreams[name] = upstream;
        switchToBranch(repo, name);
      },
      {
        output: `${leavingWarning(repo)}branch '${name}' set up to track '${upstream}'.\nSwitched to a new branch '${name}'`,
        focus: () => [id],
        pulse: ['local'],
      },
    ),
  ];
}

function goToCommit(repo, target, id) {
  const { detachedAt } = repo.head;
  const intro = detachedAt
    ? `Previous HEAD position was ${detachedAt} ${repo.commits[detachedAt].message}\n`
    : `Note: switching to '${target}'.\n${DETACHED_HELP}`;
  return [
    step(() => detachHead(repo, id), {
      output: `${leavingWarning(repo)}${intro}HEAD is now at ${id} ${repo.commits[id].message}`,
      focus: () => [id],
      pulse: ['local'],
    }),
  ];
}

function notFound(repo, target) {
  const message = `error: pathspec '${target}' did not match any file(s) known to git`;

  const remote = Object.keys(repo.remotes).find((name) => target in repo.remotes[name].branches);
  if (remote) {
    return fail(
      `${message}\n# '${target}' is on the server (${remote}) but not downloaded yet. Run git fetch first.`,
      remote === 'origin' ? 'git fetch' : `git fetch ${remote}`,
    );
  }
  const similar = closestWord(target, Object.keys(repo.branches));
  return fail(message, similar ? `git checkout ${similar}` : `git checkout -b ${target}`);
}

/** Leaving a detached HEAD can abandon commits. Git warns about that. */
function leavingWarning(repo) {
  if (!isDetached(repo)) return '';
  const { detachedAt } = repo.head;
  const kept = reachableFrom(repo, [
    ...Object.values(repo.branches),
    ...Object.values(repo.trackingRefs),
    ...repo.stashes.map((stash) => stash.base),
  ]);
  const abandoned = [...ancestors(repo, detachedAt)].filter((id) => !kept.has(id));
  if (!abandoned.length) return '';

  const list = newestFirst(repo, abandoned).map((id) => `  ${id} ${repo.commits[id].message}`);
  return `Warning: you are leaving ${plural(list.length, 'commit')} behind, not connected to
any of your branches:

${list.join('\n')}

If you want to keep ${list.length > 1 ? 'them' : 'it'} by creating a new branch, this may be a good time
to do so with:

 git branch <new-branch-name> ${detachedAt}

`;
}

function upstreamLine(repo, name) {
  const upstream = repo.upstreams[name];
  const remoteCommit = repo.trackingRefs[upstream];
  if (!remoteCommit) return '';

  const { ahead, behind } = aheadBehind(repo, repo.branches[name], remoteCommit);
  if (ahead && behind) return `\nYour branch and '${upstream}' have diverged.`;
  if (ahead) return `\nYour branch is ahead of '${upstream}' by ${plural(ahead, 'commit')}.`;
  if (behind) {
    return `\nYour branch is behind '${upstream}' by ${plural(behind, 'commit')}, and can be fast-forwarded.`;
  }
  return `\nYour branch is up to date with '${upstream}'.`;
}
