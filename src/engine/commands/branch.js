/** git branch */
import {
  aheadBehind,
  headCommit,
  isAncestor,
  isDetached,
  resolveRef,
} from '../core/history.js';
import { laneOf } from '../core/mutations.js';
import { getValue, hasFlag } from '../core/parser.js';
import { fail, print, step } from '../core/steps.js';
import { danger, success } from '../core/text.js';

const DETACHED_ERROR = 'fatal: HEAD does not point to a branch';

export function branch(repo, args) {
  const [name, startPoint] = args.positional;

  if (hasFlag(args, '--unset-upstream')) return unsetUpstream(repo);
  if (hasFlag(args, '-u', '--set-upstream-to')) return setUpstream(repo, name);
  if ('--set-upstream-to' in args.values) {
    return setUpstream(repo, args.values['--set-upstream-to']);
  }
  if ('-m' in args.values || hasFlag(args, '-M')) return renameBranch(repo, args);
  if (hasFlag(args, '-d', '-D', '--delete')) {
    if (!name) return [fail('fatal: branch name required')];
    return deleteBranch(repo, name, hasFlag(args, '-D'));
  }
  if (!name) return listBranches(repo, args);
  return createBranch(repo, name, startPoint);
}

function createBranch(repo, name, startPoint) {
  if (name in repo.branches) {
    return [fail(`fatal: a branch named '${name}' already exists`, `git checkout ${name}`)];
  }
  const start = startPoint ? resolveRef(repo, startPoint) : headCommit(repo);
  if (!start) return [fail(`fatal: not a valid object name: '${startPoint}'`)];
  return [
    step(
      () => {
        laneOf(repo, name);
        repo.branches[name] = start;
      },
      { focus: () => [start] },
    ),
  ];
}

function unsetUpstream(repo) {
  if (isDetached(repo)) return [fail(DETACHED_ERROR)];
  return [
    step(() => {
      delete repo.upstreams[repo.head.branch];
    }),
  ];
}

function setUpstream(repo, upstream) {
  if (isDetached(repo)) return [fail(DETACHED_ERROR)];
  if (!repo.trackingRefs[upstream]) {
    return [
      fail(
        `error: the requested upstream branch '${upstream}' does not exist\nhint: If you are planning on basing your work on an upstream\nhint: branch that already exists at the remote, you may need to\nhint: run "git fetch" to retrieve it.`,
      ),
    ];
  }
  const current = repo.head.branch;
  return [
    step(
      () => {
        repo.upstreams[current] = upstream;
      },
      { output: `branch '${current}' set up to track '${upstream}'.` },
    ),
  ];
}

/** "git branch -m <new>" or "git branch -m <old> <new>" */
function renameBranch(repo, args) {
  const names = [getValue(args, '-m'), ...args.positional].filter(Boolean);
  const to = names.pop();
  const from = names.pop() ?? repo.head.branch;
  if (!to) return [fail('fatal: branch name required')];
  if (!(from in repo.branches)) {
    return [fail(`error: refname refs/heads/${from} not found\nfatal: Branch rename failed`)];
  }
  if (to in repo.branches) return [fail(`fatal: a branch named '${to}' already exists`)];

  const renameKey = (map) => {
    if (map[from] === undefined) return;
    map[to] = map[from];
    delete map[from];
  };
  return [
    step(
      () => {
        renameKey(repo.branches);
        renameKey(repo.upstreams);
        if (repo.lanes[to] === undefined) renameKey(repo.lanes);
        if (repo.head.branch === from) repo.head.branch = to;
      },
      { focus: () => [repo.branches[to]] },
    ),
  ];
}

function deleteBranch(repo, name, force) {
  const id = repo.branches[name];
  if (!id) return [fail(`error: branch '${name}' not found.`)];
  if (!isDetached(repo) && name === repo.head.branch) {
    return [
      fail(`error: Cannot delete branch '${name}' checked out at '~/project'`, 'git checkout master'),
    ];
  }
  if (!force && !isAncestor(repo, id, headCommit(repo))) {
    return [
      fail(
        `error: The branch '${name}' is not fully merged.\nIf you are sure you want to delete it, run 'git branch -D ${name}'.`,
        `git branch -D ${name}`,
      ),
    ];
  }
  return [
    step(
      () => {
        delete repo.branches[name];
        delete repo.upstreams[name];
      },
      { output: `Deleted branch ${name} (was ${id}).`, focus: () => [id] },
    ),
  ];
}

function listBranches(repo, args) {
  const { detachedAt, detachedFrom } = repo.head;
  const verbose = hasFlag(args, '-v', '-vv');
  const lines = [];

  if (isDetached(repo)) {
    const word = detachedAt === detachedFrom ? 'at' : 'from';
    lines.push(success(`* (HEAD detached ${word} ${detachedFrom})`));
  }
  for (const [name, id] of Object.entries(repo.branches)) {
    const isCurrent = !isDetached(repo) && name === repo.head.branch;
    let line = `${isCurrent ? '*' : ' '} ${name}`;
    if (verbose) {
      line = `${line.padEnd(16)} ${id}${upstreamDetails(repo, name)} ${repo.commits[id].message}`;
    }
    lines.push(isCurrent ? success(line) : line);
  }
  if (hasFlag(args, '-a', '-r')) {
    lines.push(...Object.keys(repo.trackingRefs).map((ref) => danger(`  remotes/${ref}`)));
  }
  return [print(lines, { focus: () => Object.values(repo.branches) })];
}

/** " [origin/master: ahead 1]" or "" */
function upstreamDetails(repo, name) {
  const upstream = repo.upstreams[name];
  const remoteCommit = repo.trackingRefs[upstream];
  if (!remoteCommit) return '';
  const { ahead, behind } = aheadBehind(repo, repo.branches[name], remoteCommit);
  const details = [ahead && `ahead ${ahead}`, behind && `behind ${behind}`].filter(Boolean);
  return ` [${[upstream, details.join(', ')].filter(Boolean).join(': ')}]`;
}
