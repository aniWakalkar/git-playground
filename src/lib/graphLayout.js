/**
 * Turns the repository into a picture: where each commit and label is drawn.
 * Newest commits are at the top and every branch has its own column.
 */
import { createDepthLookup, headCommit, isDetached, reachableFrom } from '../engine/core/history.js';

const TOP = 50;
const LEFT = 28;
const ROW_HEIGHT = 50;
const MIN_COLUMN_WIDTH = 80;
const TAG_HEIGHT = 21;
/** The distance between the middle of a commit and its labels. */
const TAG_OFFSET = 22;

const tagWidth = (text) => text.length * 6.2 + 14;

/** The commits and labels on the user's computer. */
export function buildLocalGraph(repo) {
  const branchTips = [headCommit(repo), ...Object.values(repo.branches)];
  const onServer = new Set(Object.values(repo.remotes).flatMap((remote) => remote.objects));
  const visible = reachableFrom(repo, [
    ...branchTips,
    ...Object.values(repo.trackingRefs),
    ...repo.stashes.map((stash) => stash.base),
    ...repo.pendingCommits,
  ]);

  return layoutGraph(repo, {
    ids: Object.keys(repo.commits).filter((id) => repo.commits[id].isLocal),
    tips: branchTips,
    tags: getLocalTags(repo),
    isAbandoned: (id) => !visible.has(id),
    kindOf: (id) => (onServer.has(id) ? 'synced' : 'localOnly'),
  });
}

/** The commits and labels on the server that is shown. */
export function buildServerGraph(repo) {
  const remote = repo.remotes[repo.activeRemote];
  if (!remote) return layoutGraph(repo, { ids: [], tips: [], tags: [] });

  const tips = Object.values(remote.branches);
  const visible = new Set([...reachableFrom(repo, tips), ...remote.uploading]);
  return layoutGraph(repo, {
    ids: remote.objects.filter((id) => visible.has(id)),
    tips,
    tags: Object.entries(remote.branches).map(([name, commitId]) => ({
      key: `server:${name}`,
      commitId,
      text: name,
      kind: 'serverBranch',
    })),
    isAbandoned: () => false,
    kindOf: (id) => (repo.commits[id].isLocal ? 'synced' : 'serverOnly'),
  });
}

function getLocalTags(repo) {
  const branchTag = (name, isCurrent) => ({
    key: `branch:${name}`,
    commitId: repo.branches[name],
    text: isCurrent ? `HEAD → ${name}` : name,
    kind: isCurrent ? 'head' : 'branch',
  });
  const current = isDetached(repo) ? null : repo.head.branch;
  return [
    current
      ? branchTag(current, true)
      : { key: 'head', commitId: headCommit(repo), text: 'HEAD (detached)', kind: 'detachedHead' },
    ...Object.keys(repo.branches)
      .filter((name) => name !== current)
      .map((name) => branchTag(name, false)),
    ...Object.entries(repo.trackingRefs).map(([ref, commitId]) => ({
      key: `tracking:${ref}`,
      commitId,
      text: ref,
      kind: 'trackingBranch',
    })),
    ...repo.stashes.map((stash, index) => ({
      key: `stash:${stash.id}`,
      commitId: stash.base,
      text: `stash@{${index}}`,
      kind: 'stash',
    })),
  ];
}

function layoutGraph(repo, { ids, tips, tags, isAbandoned, kindOf }) {
  const depthOf = createDepthLookup(repo);
  const columnOf = assignColumns(repo, ids, { depthOf, tips, isAbandoned });
  const tagsOf = Object.groupBy(tags, (tag) => tag.commitId);
  const getTags = (id) => tagsOf[id] ?? [];

  // A column is as wide as its longest label.
  const columnWidths = {};
  for (const id of ids) {
    const column = columnOf[id];
    const widestTag = Math.max(0, ...getTags(id).map((tag) => tagWidth(tag.text)));
    columnWidths[column] = Math.max(
      columnWidths[column] ?? MIN_COLUMN_WIDTH,
      TAG_OFFSET * 2 + widestTag,
    );
  }
  const columns = [];
  let width = LEFT;
  for (const column of Object.keys(columnWidths).map(Number).sort((a, b) => a - b)) {
    const title = Object.keys(repo.lanes).find((name) => repo.lanes[name] === column);
    columns.push({ column, title, x: width });
    width += columnWidths[column];
  }
  const xOf = Object.fromEntries(columns.map(({ column, x }) => [column, x]));

  // A row is as high as its tallest stack of labels.
  const maxDepth = Math.max(0, ...ids.map(depthOf));
  const rowHeights = Array(maxDepth + 1).fill(ROW_HEIGHT);
  for (const id of ids) {
    const depth = depthOf(id);
    rowHeights[depth] = Math.max(rowHeights[depth], getTags(id).length * TAG_HEIGHT + 14);
  }
  const yOf = [];
  let y = TOP - ROW_HEIGHT / 2;
  for (let depth = maxDepth; depth >= 0; depth--) {
    yOf[depth] = y + rowHeights[depth] / 2;
    y += rowHeights[depth];
  }

  const nodes = ids.map((id) => ({
    ...repo.commits[id],
    key: `commit:${id}`,
    x: xOf[columnOf[id]],
    y: yOf[depthOf(id)],
    opacity: isAbandoned(id) ? 0.42 : 1,
    kind: isAbandoned(id) ? 'abandoned' : kindOf(id),
    tagCount: getTags(id).length,
  }));
  const nodeOf = Object.fromEntries(nodes.map((node) => [node.id, node]));

  return {
    columns,
    // New commits slide out of their parent, new labels out of their commit.
    nodes: nodes.map((node) => ({ ...node, enterFrom: position(nodeOf[node.parents[0]] ?? node) })),
    tags: nodes.flatMap((node) =>
      getTags(node.id).map((tag, index, all) => ({
        ...tag,
        width: tagWidth(tag.text),
        x: node.x + TAG_OFFSET,
        y: node.y + (index - (all.length - 1) / 2) * TAG_HEIGHT,
        opacity: 1,
        enterFrom: position(node),
      })),
    ),
    width: width + 10,
    height: y + 30,
  };
}

const position = ({ x, y }) => ({ x, y });

/**
 * A commit is drawn in the column of its branch. When that place is taken by
 * a commit of the same age, it moves to an extra column on the right.
 */
function assignColumns(repo, ids, { depthOf, tips, isAbandoned }) {
  // Commits on the main line of a branch choose first.
  const mainLine = new Set();
  for (const tip of tips) {
    for (let id = tip; id && !mainLine.has(id); id = repo.commits[id]?.parents[0]) mainLine.add(id);
  }
  const priority = (id) => (isAbandoned(id) ? 2 : mainLine.has(id) ? 0 : 1);
  const ordered = [...ids].sort((a, b) => priority(a) - priority(b) || depthOf(a) - depthOf(b));

  const firstExtraColumn = Math.max(0, ...Object.values(repo.lanes)) + 1;
  const taken = new Set();
  const columnOf = {};
  for (const id of ordered) {
    const place = (column) => `${depthOf(id)}:${column}`;
    let column = repo.commits[id].lane;
    if (taken.has(place(column))) column = firstExtraColumn;
    while (taken.has(place(column))) column++;
    taken.add(place(column));
    columnOf[id] = column;
  }
  return columnOf;
}
