/**
 * The repository state. It is plain JSON (no Set, Map or class), so it can be
 * saved in localStorage today and sent to an API later without any conversion.
 */
export const PROTECTED_BRANCH = 'master';
export const DEFAULT_BRANCH = 'development';
export const DEFAULT_REMOTE = 'origin';

export function createRepo() {
  return {
    /** id -> commit. See createCommit() for the shape. */
    commits: {
      C1: {
        id: 'C1',
        parents: [],
        message: 'initial commit',
        lane: 0,
        isLocal: true,
        files: ['README.md', 'index.html', 'style.css'],
      },
      C2: {
        id: 'C2',
        parents: ['C1'],
        message: 'development commit',
        lane: 1,
        isLocal: true,
        files: ['app.js'],
      },
    },

    /** Local branches: name -> commit id. */
    branches: { master: 'C1', development: 'C2' },
    /** Remote-tracking branches: "origin/master" -> commit id. */
    trackingRefs: { 'origin/master': 'C1', 'origin/development': 'C2' },
    /** Upstream of each local branch: "master" -> "origin/master". */
    upstreams: { master: 'origin/master', development: 'origin/development' },

    remotes: {
      origin: createRemote('github.com:you/project.git', {
        branches: { master: 'C1', development: 'C2' },
        objects: ['C1', 'C2'],
      }),
    },
    /** The remote shown in the server panel. */
    activeRemote: DEFAULT_REMOTE,

    head: {
      /** Current branch. Still set while detached, but then it is not used. */
      branch: DEFAULT_BRANCH,
      /** Commit id while HEAD is detached, otherwise null. */
      detachedAt: null,
      /** The commit where HEAD was first detached. */
      detachedFrom: null,
      /** Where "git checkout -" goes back to: a branch name or a commit id. */
      previous: null,
    },

    /** status: "M" modified, "U" untracked, "A" new file that is staged. */
    workingFiles: [
      { name: 'index.html', status: 'M' },
      { name: 'app.js', status: 'M' },
      { name: 'notes.txt', status: 'U' },
    ],
    stagedFiles: [],
    /** Newest first, so stashes[0] is stash@{0}. */
    stashes: [],
    trackedFiles: ['README.md', 'index.html', 'style.css', 'app.js', 'api.js', 'login.js'],

    /** Column of each branch in the tree. */
    lanes: { master: 0, development: 1 },
    /** Commits being built by a running rebase. No branch points to them yet. */
    pendingCommits: [],
    /** The branch the teammate pushed to last. */
    teammateBranch: null,
    counters: { commit: 2, teammate: 0, stash: 0 },
  };
}

export function createRemote(url, { branches = {}, objects = [] } = {}) {
  return {
    url,
    branches,
    /** Ids of all commits stored on this server. */
    objects,
    /** Commits that are being uploaded: shown before the branch moves. */
    uploading: [],
  };
}
