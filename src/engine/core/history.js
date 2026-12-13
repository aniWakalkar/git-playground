/** Read-only questions about the commit graph, HEAD and branches. */

export const isDetached = (repo) => repo.head.detachedAt !== null;

export const headCommit = (repo) => repo.head.detachedAt ?? repo.branches[repo.head.branch];

/** "development", or "detached HEAD". Used in command output. */
export const headLabel = (repo) => (isDetached(repo) ? 'detached HEAD' : repo.head.branch);

/** "branch development", or "detached HEAD". */
export const headDescription = (repo) =>
  isDetached(repo) ? 'detached HEAD' : `branch ${repo.head.branch}`;

/** The full ref name that a rebase prints. */
export const headRef = (repo) =>
  isDetached(repo) ? 'detached HEAD' : `refs/heads/${repo.head.branch}`;

/** The commit itself and everything before it. */
export function ancestors(repo, commitId) {
  const found = new Set();
  const queue = [commitId];
  while (queue.length) {
    const id = queue.pop();
    if (!id || found.has(id) || !repo.commits[id]) continue;
    found.add(id);
    queue.push(...repo.commits[id].parents);
  }
  return found;
}

/** Every commit that can be reached from any of the given commits. */
export function reachableFrom(repo, commitIds) {
  const found = new Set();
  for (const tip of commitIds) {
    for (const id of ancestors(repo, tip)) found.add(id);
  }
  return found;
}

export const isAncestor = (repo, commitId, descendantId) =>
  ancestors(repo, descendantId).has(commitId);

/** Commits that are in `tip` but not in `base`. */
export function commitsNotIn(repo, tip, base) {
  const known = ancestors(repo, base);
  return [...ancestors(repo, tip)].filter((id) => !known.has(id));
}

/** Returns depthOf(id): the longest distance from the first commit. */
export function createDepthLookup(repo) {
  const cache = {};
  const depthOf = (id) => {
    const { parents } = repo.commits[id];
    cache[id] ??= parents.length ? 1 + Math.max(...parents.map(depthOf)) : 0;
    return cache[id];
  };
  return depthOf;
}

export function oldestFirst(repo, ids) {
  const depthOf = createDepthLookup(repo);
  return [...ids].sort((a, b) => depthOf(a) - depthOf(b));
}

export function newestFirst(repo, ids) {
  const depthOf = createDepthLookup(repo);
  return [...ids].sort((a, b) => depthOf(b) - depthOf(a) || (a < b ? 1 : -1));
}

/** The newest commit that both sides share. */
export function mergeBase(repo, first, second) {
  const other = ancestors(repo, second);
  const depthOf = createDepthLookup(repo);
  return [...ancestors(repo, first)]
    .filter((id) => other.has(id))
    .sort((a, b) => depthOf(b) - depthOf(a))[0];
}

export const aheadBehind = (repo, local, remote) => ({
  ahead: commitsNotIn(repo, local, remote).length,
  behind: commitsNotIn(repo, remote, local).length,
});

/** Non-merge commits that a rebase onto `base` has to replay, oldest first. */
export const commitsToReplay = (repo, base) =>
  oldestFirst(
    repo,
    commitsNotIn(repo, headCommit(repo), base).filter(
      (id) => repo.commits[id].parents.length < 2,
    ),
  );

/** "origin/feature/x" -> { remote: "origin", branch: "feature/x" } */
export function splitTrackingRef(ref) {
  const slash = ref.indexOf('/');
  return { remote: ref.slice(0, slash), branch: ref.slice(slash + 1) };
}

/** The current branch's upstream ("origin/development") or undefined. */
export const currentUpstream = (repo) =>
  isDetached(repo) ? undefined : repo.upstreams[repo.head.branch];

/**
 * Turns HEAD, a branch, origin/x or a commit id into a commit id.
 * Suffixes such as ~2 and ^ also work. Returns null when nothing matches.
 */
export function resolveRef(repo, ref) {
  const match = /^([^~^]+)(.*)$/.exec(ref ?? '');
  if (!match) return null;
  const [, name, suffix] = match;

  const localCommit = (id) => (repo.commits[id]?.isLocal ? id : null);
  let id =
    name === 'HEAD' || name === '@'
      ? headCommit(repo)
      : (repo.branches[name] ??
        repo.trackingRefs[name] ??
        localCommit(name) ??
        localCommit(name.toUpperCase()));

  for (const [, symbol, count] of suffix.matchAll(/([~^])(\d*)/g)) {
    const steps = symbol === '~' && count !== '' ? Number(count) : 1;
    for (let i = 0; i < steps && id; i++) id = repo.commits[id].parents[0];
  }
  return id ?? null;
}

/** " (HEAD -> master, origin/master)" or "" */
export function refDecoration(repo, commitId) {
  const names = [];
  if (repo.head.detachedAt === commitId) names.push('HEAD');
  if (!isDetached(repo) && headCommit(repo) === commitId) {
    names.push(`HEAD -> ${repo.head.branch}`);
  }
  for (const [branch, id] of Object.entries(repo.branches)) {
    const isCurrent = !isDetached(repo) && branch === repo.head.branch;
    if (id === commitId && !isCurrent) names.push(branch);
  }
  for (const [ref, id] of Object.entries(repo.trackingRefs)) {
    if (id === commitId) names.push(ref);
  }
  return names.length ? ` (${names.join(', ')})` : '';
}
