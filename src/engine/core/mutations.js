/** Small changes to the repository that several commands share. */
import { headCommit, isDetached } from './history.js';

export const nextCommitId = (repo) => `C${++repo.counters.commit}`;

/** Moves the current branch (or the detached HEAD) to a commit. */
export function moveHead(repo, commitId) {
  if (isDetached(repo)) repo.head.detachedAt = commitId;
  else repo.branches[repo.head.branch] = commitId;
}

function rememberPosition(repo) {
  repo.head.previous = repo.head.detachedAt ?? repo.head.branch;
}

export function switchToBranch(repo, branch) {
  rememberPosition(repo);
  Object.assign(repo.head, { branch, detachedAt: null, detachedFrom: null });
}

export function detachHead(repo, commitId) {
  rememberPosition(repo);
  Object.assign(repo.head, { detachedAt: commitId, detachedFrom: commitId });
}

/** The tree column of a branch. A new branch gets the next free column. */
export function laneOf(repo, branch) {
  repo.lanes[branch] ??= Math.max(-1, ...Object.values(repo.lanes)) + 1;
  return repo.lanes[branch];
}

/** The tree column for a new commit on HEAD. */
export const headLane = (repo) =>
  isDetached(repo) ? repo.commits[headCommit(repo)].lane : laneOf(repo, repo.head.branch);

export function createCommit(
  repo,
  { id, parents, message, files = [], lane = headLane(repo), isLocal = true, copiedFrom },
) {
  repo.commits[id] = { id, parents, message, lane, isLocal, files: [...files] };
  // The first original of a cherry-picked or rebased commit.
  if (copiedFrom) {
    repo.commits[id].copiedFrom = repo.commits[copiedFrom].copiedFrom ?? copiedFrom;
  }
  return repo.commits[id];
}

export function trackFiles(repo, names) {
  repo.trackedFiles = [...new Set([...repo.trackedFiles, ...names])];
}
