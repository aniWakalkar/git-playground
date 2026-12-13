/** Helper commands that are not part of git: touch, edit, rm, teammate, ... */
import { changedFiles, fileNames, findFile, putFile } from '../core/files.js';
import { isDetached, reachableFrom, splitTrackingRef } from '../core/history.js';
import { createCommit, laneOf } from '../core/mutations.js';
import {
  createRepo,
  DEFAULT_BRANCH,
  DEFAULT_REMOTE,
  PROTECTED_BRANCH,
} from '../core/repo.js';
import { fail, print, step } from '../core/steps.js';
import { hint } from '../core/text.js';
import { HELP } from './help.js';

const NEW_FILE_NAMES = [
  'login.html', 'signup.html', 'cart.js', 'profile.js', 'header.css',
  'footer.css', 'search.js', 'todo.txt', 'data.json', 'contact.html',
];
const TEAMMATE_FILES = [
  'index.html', 'app.js', 'style.css', 'README.md', 'api.js',
  'login.js', 'utils.js', 'config.json', 'about.html', 'test.js',
];
const TEAMMATE_MESSAGES = [
  'fix typo', 'update api', 'add tests', 'improve layout', 'bump version', 'refactor utils',
];

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];

export const help = () => [print(HELP)];

export const clear = () => [{ clearTerminal: true }];

/** Back to the very first state. */
export function resetPlayground(repo) {
  return [
    step(
      () => {
        for (const key of Object.keys(repo)) delete repo[key];
        Object.assign(repo, createRepo());
      },
      { clearTerminal: true, pulse: ['local', 'server'] },
    ),
  ];
}

/** touch [file]: creates a new file. */
export function addFile(repo, args) {
  const usedNames = [
    ...repo.trackedFiles,
    ...fileNames(changedFiles(repo)),
    ...repo.stashes.flatMap((stash) => fileNames(stash.files)),
  ];
  const [requested] = args.positional;
  if (requested && usedNames.includes(requested)) {
    return [print([hint(`# ${requested} already exists. To change it: edit ${requested}`)])];
  }

  let name = requested ?? pickRandom(NEW_FILE_NAMES.filter((item) => !usedNames.includes(item)));
  for (let number = 1; !name; number++) {
    const candidate = `file${number}.txt`;
    if (!usedNames.includes(candidate)) name = candidate;
  }
  return [
    step(() => putFile(repo.workingFiles, name, 'U'), {
      output: [hint(`# (you created a new file: ${name})`)],
      pulse: ['working'],
    }),
  ];
}

/** edit [file]: changes a file. */
export function editFile(repo, args) {
  const unchanged = repo.trackedFiles.filter((name) => !findFile(repo.workingFiles, name));
  const name = args.positional[0] ?? pickRandom(unchanged);
  if (!name) {
    return [print([hint('# every tracked file is already modified')], { pulse: ['working'] })];
  }
  if (findFile(repo.workingFiles, name)) {
    return [print([hint(`# ${name} is already modified`)], { pulse: ['working'] })];
  }
  const isKnown = repo.trackedFiles.includes(name) || findFile(repo.stagedFiles, name);
  return [
    step(() => putFile(repo.workingFiles, name, isKnown ? 'M' : 'U'), {
      output: [hint(`# (you edited ${name} in your editor)`)],
      pulse: ['working'],
    }),
  ];
}

/** rm <file>: deletes a new file that git does not track yet. */
export function removeFile(repo, args) {
  const [name] = args.positional;
  if (!name) return [fail('usage: rm <file>')];
  const file = findFile(repo.workingFiles, name);
  if (file?.status !== 'U') {
    const isKnown = repo.trackedFiles.includes(name) || findFile(changedFiles(repo), name);
    return [
      isKnown
        ? fail(
            `# rm: only new (U) files can be deleted here. To undo changes: git restore ${name}`,
            file && `git restore ${name}`,
          )
        : fail(`rm: cannot remove '${name}': No such file or directory`),
    ];
  }
  return [
    step(
      () => {
        repo.workingFiles = repo.workingFiles.filter((item) => item.name !== name);
      },
      { pulse: ['working'] },
    ),
  ];
}

/** An error text for a bad branch name, or "" when the name is fine. */
export function validateBranchName(name) {
  if (!name) return 'Branch name is required';
  if (/\s/.test(name)) return 'Spaces are not allowed. Use - instead';
  const isValid =
    /^[\w][\w./-]*$/.test(name) &&
    !/\.\.|\/\/|[./]$|\.lock$/.test(name) &&
    name !== 'HEAD';
  return isValid ? '' : 'Not a valid branch name';
}

/** The server branches a teammate can use, and the ones to preselect. */
export function getTeammateOptions(repo) {
  const branches = Object.keys(repo.remotes[DEFAULT_REMOTE]?.branches ?? {});
  const startFrom = branches.includes(DEFAULT_BRANCH) ? DEFAULT_BRANCH : branches[0];
  const pushTo = branches.includes(repo.teammateBranch) ? repo.teammateBranch : startFrom;
  return { branches, startFrom, pushTo };
}

/**
 * teammate [branch]            pushes a commit to a server branch
 * teammate -b <name> [<from>]  creates a server branch with a first commit
 */
export function teammate(repo, args) {
  const server = repo.remotes[DEFAULT_REMOTE];
  if (!server) return [fail('# teammate: there is no remote called origin')];
  const { branches, startFrom, pushTo } = getTeammateOptions(repo);
  if (!branches.length) return [fail('# teammate: origin has no branches yet')];

  const newBranch = args.values['-b'];
  const isNew = newBranch !== undefined;
  const from = args.positional[0] ?? (isNew ? startFrom : pushTo);
  if (!branches.includes(from)) {
    return [
      fail(
        `# teammate: there is no branch '${from}' on the server\n# server branches: ${branches.join(', ')}`,
      ),
    ];
  }
  if (isNew) {
    const problem = validateBranchName(newBranch);
    if (problem) return [fail(`# teammate: ${problem}`)];
    if (branches.includes(newBranch)) {
      return [
        fail(
          `# teammate: branch '${newBranch}' already exists on the server`,
          `teammate ${newBranch}`,
        ),
      ];
    }
  }

  const branch = newBranch ?? from;
  const id = `T${++repo.counters.teammate}`;
  const file = pickRandom(TEAMMATE_FILES);
  const message = isNew ? `start ${newBranch}` : pickRandom(TEAMMATE_MESSAGES);
  return [
    step(
      () => {
        createCommit(repo, {
          id,
          parents: [server.branches[from]],
          message: `teammate: ${message}`,
          lane: laneOf(repo, branch),
          isLocal: false,
          files: [file],
        });
        server.objects.push(id);
        server.branches[branch] = id;
        repo.activeRemote = DEFAULT_REMOTE;
        repo.teammateBranch = branch;
      },
      {
        output: [
          hint(
            isNew
              ? `# 👥 teammate created branch ${branch} from ${from} and pushed ${id}`
              : `# 👥 teammate pushed ${id} to origin/${branch}`,
          ),
        ],
        focus: () => [id],
        pulse: ['server'],
      },
    ),
  ];
}

/** Deletes every branch except master, locally and on all servers. */
export function cleanBranches(repo) {
  const isProtected = (name) => name === PROTECTED_BRANCH;
  if (!repo.branches[PROTECTED_BRANCH]) return [fail('# clean: there is no master branch')];

  const localBranches = Object.keys(repo.branches).filter((name) => !isProtected(name));
  const serverBranches = Object.entries(repo.remotes).flatMap(([remote, { branches }]) =>
    Object.keys(branches)
      .filter((name) => !isProtected(name))
      .map((branch) => ({ remote, branch })),
  );
  const isOnMaster = !isDetached(repo) && isProtected(repo.head.branch);
  if (isOnMaster && !localBranches.length && !serverBranches.length) {
    return [print([hint('# nothing to clean: only master exists')])];
  }

  const output = [
    ...(isOnMaster ? [] : ["Switched to branch 'master'"]),
    ...localBranches.map((name) => `Deleted branch ${name} (was ${repo.branches[name]}).`),
    ...serverBranches.map(({ remote, branch }) => `Deleted remote branch ${remote}/${branch}`),
  ];
  const focus = () => [repo.branches[PROTECTED_BRANCH]];

  return [
    step(
      () => {
        repo.head = {
          branch: PROTECTED_BRANCH,
          detachedAt: null,
          detachedFrom: null,
          previous: null,
        };
        for (const name of localBranches) {
          delete repo.branches[name];
          delete repo.upstreams[name];
        }
        for (const { remote, branch } of serverBranches) {
          delete repo.remotes[remote].branches[branch];
        }
        for (const ref of Object.keys(repo.trackingRefs)) {
          if (!isProtected(splitTrackingRef(ref).branch)) delete repo.trackingRefs[ref];
        }
      },
      { output, focus, pulse: ['local', 'server'] },
    ),
    step(() => removeUnreachableCommits(repo), { focus }),
  ];
}

function removeUnreachableCommits(repo) {
  const remotes = Object.values(repo.remotes);
  const kept = reachableFrom(repo, [
    ...Object.values(repo.branches),
    ...Object.values(repo.trackingRefs),
    ...remotes.flatMap((remote) => Object.values(remote.branches)),
  ]);
  for (const id of Object.keys(repo.commits)) {
    if (!kept.has(id)) delete repo.commits[id];
  }
  for (const remote of remotes) {
    remote.objects = remote.objects.filter((id) => kept.has(id));
  }
  // Stashed work is never thrown away: it moves to master.
  for (const stash of repo.stashes) {
    if (!kept.has(stash.base)) stash.base = repo.branches[PROTECTED_BRANCH];
  }
  repo.lanes = { [PROTECTED_BRANCH]: repo.lanes[PROTECTED_BRANCH] };
}
