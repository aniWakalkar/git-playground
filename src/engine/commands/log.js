/** git log, including the text tree of --graph */
import { headCommit, newestFirst, reachableFrom, refDecoration, resolveRef } from '../core/history.js';
import { getValue, hasFlag } from '../core/parser.js';
import { fail, print } from '../core/steps.js';
import { danger, highlight, success } from '../core/text.js';

const COUNT_OPTION = /^-\d+$/;

export function log(repo, args) {
  const oneline = hasFlag(args, '--oneline');
  const countOption = args.positional.find((word) => COUNT_OPTION.test(word));
  const limit = Number(getValue(args, '-n', '--max-count') ?? countOption?.slice(1) ?? Infinity);

  const refs = args.positional.filter((word) => !COUNT_OPTION.test(word));
  const unknown = refs.find((ref) => !resolveRef(repo, ref));
  if (unknown) {
    return [
      fail(
        `fatal: ambiguous argument '${unknown}': unknown revision or path not in the working tree.`,
      ),
    ];
  }

  let tips = [headCommit(repo)];
  if (hasFlag(args, '--all')) {
    tips = [...tips, ...Object.values(repo.branches), ...Object.values(repo.trackingRefs)];
  } else if (refs.length) {
    tips = refs.map((ref) => resolveRef(repo, ref));
  }

  const allIds = newestFirst(repo, reachableFrom(repo, tips));
  const ids = allIds.slice(0, limit);
  const rows = hasFlag(args, '--graph')
    ? drawGraph(repo, ids, new Set(allIds))
    : ids.map((id) => ({ id, before: [], prefix: '', after: [], details: '' }));

  const lines = rows.flatMap(({ id, before, prefix, after, details }) => [
    ...before.map(danger),
    [
      danger(prefix),
      ...(oneline ? [] : [highlight('commit ')]),
      highlight(id),
      success(refDecoration(repo, id)),
      ...(oneline ? [` ${repo.commits[id].message}`] : []),
    ],
    ...after.map(danger),
    ...(oneline ? [] : commitDetails(repo.commits[id]).map((text) => [danger(details), text])),
  ]);
  return [print(lines, { focus: () => ids.slice(0, 8) })];
}

const commitDetails = (commit) => [
  'Author: You <you@example.com>',
  '',
  `    ${commit.message}`,
  '',
];

/** One row of the text tree. Every column is two characters wide. */
function drawRow(width, symbolAt) {
  const characters = Array(width * 2).fill(' ');
  for (let column = 0; column < width; column++) {
    const symbol = symbolAt(column);
    const isSlanted = symbol === '/' || symbol === '\\';
    characters[isSlanted ? column * 2 - 1 : column * 2] = symbol;
  }
  return characters.join('');
}

/**
 * Walks from the newest to the oldest commit. `columns` holds the commit that
 * each open line is waiting for.
 */
function drawGraph(repo, ids, knownIds) {
  let columns = [];
  return ids.map((id) => {
    const before = [];
    const after = [];

    // Several lines wait for this commit: they join here.
    const firstColumn = columns.indexOf(id);
    const joins = (column) => column !== firstColumn && columns[column] === id;
    if (columns.some((_, column) => joins(column))) {
      before.push(drawRow(columns.length, (column) => (joins(column) ? '/' : '|')));
      columns = columns.filter((waitingFor, column) => waitingFor !== id || column === firstColumn);
    }
    if (firstColumn < 0) columns.push(id);

    const current = columns.indexOf(id);
    const prefix = drawRow(columns.length, (column) => (column === current ? '*' : '|'));

    const [parent, secondParent] = repo.commits[id].parents.filter((p) => knownIds.has(p));
    if (!parent) {
      columns.splice(current, 1);
    } else {
      columns[current] = parent;
      if (secondParent && !columns.includes(secondParent)) {
        columns.splice(current + 1, 0, secondParent);
        after.push(drawRow(columns.length, (column) => (column === current + 1 ? '\\' : '|')));
      }
    }
    return { id, before, prefix, after, details: drawRow(columns.length, () => '|') };
  });
}
