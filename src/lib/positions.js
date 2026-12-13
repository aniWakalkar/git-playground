/**
 * Finds where a file, commit or stash is on the screen, so things can fly
 * there. Components mark those elements with data attributes:
 *
 *   data-zone="working|staging" with data-file="app.js" inside
 *   data-graph="local|server"   with data-commit="C1" inside
 *   data-stash="1"              or data-zone="stash" as a fallback
 */
const find = (root, attribute, value) =>
  [...(root?.querySelectorAll(`[data-${attribute}]`) ?? [])].find(
    (element) => element.dataset[attribute] === String(value),
  );

const finders = {
  file({ zone, name }) {
    const panel = find(document, 'zone', zone);
    return centerOf(find(panel, 'file', name) ?? panel);
  },
  stash({ id }) {
    return centerOf(find(document, 'stash', id) ?? find(document, 'zone', 'stash'));
  },
  commit({ graph, id }) {
    const svg = find(document, 'graph', graph);
    const node = find(svg, 'commit', id);
    if (!node) return null;
    // A new commit is still moving, so use the place where it will end up.
    const { left, top } = svg.getBoundingClientRect();
    return { x: left + Number(node.dataset.x), y: top + Number(node.dataset.y) };
  },
};

function centerOf(element) {
  if (!element) return null;
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

/** Returns { x, y } inside the window, or null when it is not on the screen. */
export function findPosition(target) {
  if (typeof document === 'undefined') return null;
  return finders[target.type](target);
}
