/** git fetch, pull, push: everything that talks to a server */
import {
  ancestors,
  currentUpstream,
  headCommit,
  isAncestor,
  isDetached,
  oldestFirst,
  splitTrackingRef,
} from '../core/history.js';
import { trackFiles } from '../core/mutations.js';
import { hasFlag } from '../core/parser.js';
import { at, continueWith, fail, flyCommit, print, step } from '../core/steps.js';
import { closestWord } from '../core/text.js';
import { mergeInto } from './merge.js';
import { rebaseOnto } from './rebase.js';

function unknownRemote(repo, name) {
  const names = Object.keys(repo.remotes);
  const help = names.length
    ? `# remotes you have: ${names.join(', ')}`
    : '# you have no remotes. Add one: git remote add origin <url>';
  return [
    fail(
      `fatal: '${name}' does not appear to be a git repository\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\nand the repository exists.\n\n${help}`,
    ),
  ];
}

export function fetch(repo, args) {
  if (hasFlag(args, '--all')) {
    const names = Object.keys(repo.remotes);
    if (!names.length) return [fail('# no remotes to fetch from')];
    return names.flatMap((name) => [print(`Fetching ${name}`), ...fetchSteps(repo, name)]);
  }
  const upstream = currentUpstream(repo);
  const [remote = upstream ? splitTrackingRef(upstream).remote : 'origin', branch] =
    args.positional;
  if (!repo.remotes[remote]) return unknownRemote(repo, remote);
  return fetchSteps(repo, remote, branch);
}

/** Downloads one branch, or every branch when `onlyBranch` is not given. */
function fetchSteps(repo, remoteName, onlyBranch) {
  const { url, branches } = repo.remotes[remoteName];
  if (onlyBranch && !(onlyBranch in branches)) {
    return [fail(`fatal: couldn't find remote ref ${onlyBranch}`)];
  }
  const showRemote = () => {
    repo.activeRemote = remoteName;
  };
  const changed = Object.keys(branches).filter(
    (name) =>
      (!onlyBranch || name === onlyBranch) &&
      branches[name] !== repo.trackingRefs[`${remoteName}/${name}`],
  );
  if (!changed.length) {
    return [
      step(showRemote, {
        pulse: ['server'],
        focus: () => (onlyBranch ? [branches[onlyBranch]] : []),
      }),
    ];
  }

  const steps = [
    step(showRemote, {
      output: `From ${url}`,
      focus: () => changed.map((name) => branches[name]),
      pulse: ['server'],
    }),
  ];
  const requested = new Set();
  for (const name of changed) {
    const tip = branches[name];
    const missing = [...ancestors(repo, tip)].filter(
      (id) => !repo.commits[id].isLocal && !requested.has(id),
    );
    missing.forEach((id) => requested.add(id));
    if (missing.length) steps.push(downloadStep(repo, missing));
    steps.push(moveTrackingRefStep(repo, remoteName, name, tip));
  }
  return steps;
}

function downloadStep(repo, ids) {
  return step(
    () => {
      for (const id of ids) {
        repo.commits[id].isLocal = true;
        trackFiles(repo, repo.commits[id].files);
      }
    },
    {
      flights: () => ids.map((id) => flyCommit(id, at.commit('server', id), at.commit('local', id))),
      focus: () => ids,
    },
  );
}

function moveTrackingRefStep(repo, remoteName, branch, tip) {
  const ref = `${remoteName}/${branch}`;
  const previous = repo.trackingRefs[ref];
  const name = branch.padEnd(12);
  return step(
    () => {
      repo.trackingRefs[ref] = tip;
    },
    {
      output: previous
        ? `   ${previous}..${tip}  ${name} -> ${ref}`
        : ` * [new branch]      ${name} -> ${ref}`,
      focus: () => [tip],
    },
  );
}

export function pull(repo, args) {
  let [remote, branch] = args.positional;
  if (remote && !repo.remotes[remote]) return unknownRemote(repo, remote);

  // A plain "git pull" downloads every branch, "git pull origin x" only x.
  const onlyBranch = branch;
  if (!branch) {
    if (isDetached(repo)) {
      return [
        fail(
          'You are not currently on a branch.\nPlease specify which branch you want to merge with.\nSee git-pull(1) for details.\n\n    git pull <remote> <branch>\n',
          'git pull origin development',
        ),
      ];
    }
    const upstream = currentUpstream(repo);
    const upstreamParts = upstream && splitTrackingRef(upstream);
    if (!upstream || (remote && upstreamParts.remote !== remote)) {
      return [noTrackingInformation(repo, remote ?? 'origin')];
    }
    ({ remote, branch } = upstreamParts);
  }

  if (!repo.remotes[remote]) return unknownRemote(repo, remote);
  if (!(branch in repo.remotes[remote].branches)) {
    return [fail(`fatal: couldn't find remote ref ${branch}`)];
  }
  const combine = hasFlag(args, '--rebase', '-r') ? rebaseOnto : mergeInto;
  return [
    ...fetchSteps(repo, remote, onlyBranch),
    continueWith(() => combine(repo, `${remote}/${branch}`)),
  ];
}

function noTrackingInformation(repo, remote) {
  const { branch } = repo.head;
  const isOnServer = repo.remotes[remote]?.branches[branch];
  return fail(
    `There is no tracking information for the current branch.\nPlease specify which branch you want to merge with.\nSee git-pull(1) for details.\n\n    git pull <remote> <branch>\n\nIf you wish to set tracking information for this branch you can do so with:\n\n    git branch --set-upstream-to=${remote}/<branch> ${branch}\n`,
    `git pull ${remote} ${isOnServer ? branch : 'development'}`,
  );
}

export function push(repo, args) {
  const force = hasFlag(args, '-f', '--force', '--force-with-lease');
  const setUpstream = hasFlag(args, '-u', '--set-upstream');

  const { error, remoteName, source, destination } = findPushTarget(repo, args, setUpstream);
  if (error) return error;

  const remote = repo.remotes[remoteName];
  const { url } = remote;
  const tip = source === 'HEAD' ? headCommit(repo) : repo.branches[source];
  if (!tip) {
    const similar = closestWord(source, Object.keys(repo.branches));
    return [
      fail(
        `error: src refspec ${source} does not match any\nerror: failed to push some refs to '${url}'`,
        similar && `git push ${remoteName} ${similar}`,
      ),
    ];
  }
  if (!destination) {
    return [
      fail(
        `error: The destination you provided is not a full refname\n# use: git push ${remoteName} HEAD:<branch-name>`,
      ),
    ];
  }

  const ref = `${remoteName}/${destination}`;
  const localBranch = source !== 'HEAD' ? source : isDetached(repo) ? null : repo.head.branch;
  const tracksNow = setUpstream && localBranch;
  const updateUpstream = () => {
    if (tracksNow) repo.upstreams[localBranch] = ref;
  };
  const showRemote = () => {
    repo.activeRemote = remoteName;
  };

  const previous = remote.branches[destination];
  if (previous === tip) {
    return [
      step(
        () => {
          showRemote();
          updateUpstream();
        },
        { output: 'Everything up-to-date', focus: () => [tip], pulse: ['server'] },
      ),
    ];
  }

  const isFastForward = !previous || isAncestor(repo, previous, tip);
  if (!isFastForward && !force) {
    const reason = repo.commits[previous]?.isLocal ? 'non-fast-forward' : 'fetch first';
    return [
      fail(
        `To ${url}\n ! [rejected]        ${source} -> ${destination} (${reason})\nerror: failed to push some refs to '${url}'\nhint: Updates were rejected because the remote contains work that you do\nhint: not have locally. You may want to first integrate the remote changes\nhint: (e.g., 'git pull ...') before pushing again.`,
        `git pull ${remoteName} ${destination}`,
      ),
    ];
  }

  const missing = oldestFirst(
    repo,
    [...ancestors(repo, tip)].filter((id) => !remote.objects.includes(id)),
  );
  const objectCount = missing.length * 3 + 1;
  const steps = [
    step(showRemote, {
      output: `Enumerating objects: ${objectCount}, done.\nWriting objects: 100% (${objectCount}/${objectCount}), done.`,
      pulse: ['server'],
    }),
  ];
  if (missing.length) steps.push(uploadStep(remote, missing));

  let result = `To ${url}\n`;
  if (!previous) {
    if (remoteName === 'origin') {
      result += `remote: Create a pull request for '${destination}' on GitHub by visiting:\nremote:   https://github.com/you/project/pull/new/${destination}\n`;
    }
    result += ` * [new branch]      ${source} -> ${destination}`;
  } else if (isFastForward) {
    result += `   ${previous}..${tip}  ${source} -> ${destination}`;
  } else {
    result += ` +  ${previous}...${tip}  ${source} -> ${destination} (forced update)`;
  }
  if (tracksNow) result += `\nbranch '${localBranch}' set up to track '${ref}'.`;

  steps.push(
    step(
      () => {
        remote.branches[destination] = tip;
        remote.uploading = [];
        repo.trackingRefs[ref] = tip;
        updateUpstream();
      },
      { output: result, focus: () => [tip], pulse: ['server'] },
    ),
  );
  return steps;
}

function uploadStep(remote, ids) {
  return step(
    () => {
      remote.objects.push(...ids);
      remote.uploading = ids;
    },
    {
      flights: () => ids.map((id) => flyCommit(id, at.commit('local', id), at.commit('server', id))),
      focus: () => ids,
    },
  );
}

/** Finds out what "git push [remote] [source[:destination]]" should push, and where. */
function findPushTarget(repo, args, setUpstream) {
  const [remote, refspec] = args.positional;
  if (remote && !repo.remotes[remote]) return { error: unknownRemote(repo, remote) };

  if (refspec) {
    let [source, destination = source] = refspec.split(':');
    if (destination === 'HEAD') destination = isDetached(repo) ? null : repo.head.branch;
    return { remoteName: remote, source, destination };
  }

  if (isDetached(repo)) {
    return {
      error: [
        fail(
          'fatal: You are not currently on a branch.\nTo push the history leading to the current (detached HEAD)\nstate now, use\n\n    git push origin HEAD:<name-of-remote-branch>\n',
        ),
      ],
    };
  }

  const source = repo.head.branch;
  const upstream = repo.upstreams[source] && splitTrackingRef(repo.upstreams[source]);
  if (upstream && (!remote || upstream.remote === remote)) {
    if (!repo.remotes[upstream.remote]) return { error: unknownRemote(repo, upstream.remote) };
    return { remoteName: upstream.remote, source, destination: upstream.branch };
  }
  if (remote && setUpstream) return { remoteName: remote, source, destination: source };

  const suggested = remote ?? 'origin';
  return {
    error: [
      fail(
        `fatal: The current branch ${source} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream ${suggested} ${source}\n`,
        `git push -u ${suggested} ${source}`,
      ),
    ],
  };
}
