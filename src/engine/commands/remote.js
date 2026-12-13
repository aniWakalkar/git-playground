/** git remote */
import { splitTrackingRef } from '../core/history.js';
import { hasFlag } from '../core/parser.js';
import { createRemote } from '../core/repo.js';
import { fail, print, step } from '../core/steps.js';

const subcommands = {
  add: addRemote,
  remove: removeRemote,
  rm: removeRemote,
  rename: renameRemote,
  show: showRemote,
  'get-url': getUrl,
  'set-url': setUrl,
};

export function remote(repo, args) {
  const [subcommand, ...rest] = args.positional;
  if (!subcommand) return listRemotes(repo, hasFlag(args, '-v', '--verbose'));
  if (!Object.hasOwn(subcommands, subcommand)) {
    return [fail(`error: unknown subcommand: ${subcommand}`)];
  }
  return subcommands[subcommand](repo, ...rest);
}

const belongsTo = (remoteName) => (ref) => splitTrackingRef(ref).remote === remoteName;

function listRemotes(repo, verbose) {
  const lines = Object.entries(repo.remotes).map(([name, { url }]) =>
    verbose ? `${name}\t${url} (fetch)\n${name}\t${url} (push)` : name,
  );
  return [print(lines.join('\n'), { pulse: ['server'] })];
}

function addRemote(repo, name, url) {
  if (!name || !url) {
    return [
      fail(
        'usage: git remote add [<options>] <name> <url>',
        'git remote add upstream https://github.com/team/project.git',
      ),
    ];
  }
  if (repo.remotes[name]) return [fail(`error: remote ${name} already exists.`)];
  if (!/^[\w.-]+$/.test(name)) return [fail(`fatal: '${name}' is not a valid remote name`)];
  return [
    step(
      () => {
        repo.remotes[name] = createRemote(url);
        repo.activeRemote = name;
      },
      { pulse: ['server'] },
    ),
  ];
}

function removeRemote(repo, name) {
  if (!repo.remotes[name]) return [fail(`error: No such remote: '${name}'`)];
  return [
    step(
      () => {
        delete repo.remotes[name];
        const isRemoved = belongsTo(name);
        for (const ref of Object.keys(repo.trackingRefs)) {
          if (isRemoved(ref)) delete repo.trackingRefs[ref];
        }
        for (const [branch, upstream] of Object.entries(repo.upstreams)) {
          if (isRemoved(upstream)) delete repo.upstreams[branch];
        }
        if (repo.activeRemote === name) {
          repo.activeRemote = Object.keys(repo.remotes)[0] ?? null;
        }
      },
      { pulse: ['server', 'local'] },
    ),
  ];
}

function renameRemote(repo, from, to) {
  if (!repo.remotes[from]) return [fail(`error: No such remote: '${from}'`)];
  if (!to) return [fail('usage: git remote rename <old> <new>')];
  if (repo.remotes[to]) return [fail(`error: remote ${to} already exists.`)];
  const isRenamed = belongsTo(from);
  const newRef = (ref) => `${to}/${splitTrackingRef(ref).branch}`;
  return [
    step(
      () => {
        repo.remotes[to] = repo.remotes[from];
        delete repo.remotes[from];
        for (const ref of Object.keys(repo.trackingRefs).filter(isRenamed)) {
          repo.trackingRefs[newRef(ref)] = repo.trackingRefs[ref];
          delete repo.trackingRefs[ref];
        }
        for (const [branch, upstream] of Object.entries(repo.upstreams)) {
          if (isRenamed(upstream)) repo.upstreams[branch] = newRef(upstream);
        }
        if (repo.activeRemote === from) repo.activeRemote = to;
      },
      { output: 'Renaming remote references: 100%, done.', pulse: ['server', 'local'] },
    ),
  ];
}

function getUrl(repo, name) {
  if (!repo.remotes[name]) return [fail(`error: No such remote '${name}'`)];
  return [print(repo.remotes[name].url)];
}

function setUrl(repo, name, url) {
  if (!repo.remotes[name]) return [fail(`error: No such remote '${name}'`)];
  if (!url) return [fail('usage: git remote set-url <name> <newurl>')];
  return [
    step(() => {
      repo.remotes[name].url = url;
    }),
  ];
}

function showRemote(repo, name) {
  if (!name) return listRemotes(repo, false);
  if (!repo.remotes[name]) {
    return [fail(`fatal: '${name}' does not appear to be a git repository`)];
  }
  const { url, branches } = repo.remotes[name];
  const remoteBranches = Object.keys(branches).map((branch) => {
    const isTracked = repo.trackingRefs[`${name}/${branch}`];
    const state = isTracked ? 'tracked' : `new (next fetch will store in remotes/${name})`;
    return `    ${branch.padEnd(14)} ${state}`;
  });
  const localBranches = Object.entries(repo.upstreams)
    .filter(([, upstream]) => belongsTo(name)(upstream))
    .map(
      ([branch, upstream]) =>
        `    ${branch.padEnd(14)} merges with remote ${splitTrackingRef(upstream).branch}`,
    );
  return [
    step(
      () => {
        repo.activeRemote = name;
      },
      {
        output: `* remote ${name}\n  Fetch URL: ${url}\n  Push  URL: ${url}\n  Remote branches:\n${remoteBranches.join('\n')}\n  Local branches configured for 'git pull':\n${localBranches.join('\n')}`,
        pulse: ['server'],
      },
    ),
  ];
}
