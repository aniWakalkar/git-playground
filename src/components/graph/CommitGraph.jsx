import { useLayoutEffect, useRef } from 'react';
import { useAnimatedGraph } from '../../hooks/useAnimatedGraph.js';
import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { CommitEdge } from './CommitEdge.jsx';
import { CommitNode } from './CommitNode.jsx';
import { GraphTag } from './GraphTag.jsx';

/** Draws one tree. `graph` comes from lib/graphLayout.js. */
export function CommitGraph({ name, graph, emptyText }) {
  const focus = usePlaygroundStore((state) => state.scene.focus);
  const { columns, nodes, tags, width, height } = useAnimatedGraph(graph);
  const container = useRef(null);
  useScrollToCommit(container, graph, focus);

  const nodeById = Object.fromEntries(nodes.map((node) => [node.id, node]));
  return (
    <div ref={container} className="min-h-0 flex-1 overflow-auto">
      {nodes.length === 0 && <p className="p-5 text-[13px] text-muted">{emptyText}</p>}
      <svg
        data-graph={name}
        width={width}
        height={height}
        className={`block min-h-full min-w-full ${nodes.length ? '' : 'hidden'}`}
      >
        {columns.map(({ column, title, x }) => (
          <g key={column}>
            <line x1={x} x2={x} y1={28} y2="100%" strokeWidth={1.5} className="stroke-grid" />
            <text x={x - 12} y={20} className="fill-muted text-[10.5px] font-bold tracking-[.3px]">
              {shorten(title)}
            </text>
          </g>
        ))}
        {nodes.flatMap((node) =>
          node.parents
            .filter((id) => nodeById[id])
            .map((id) => <CommitEdge key={`${id}-${node.id}`} from={nodeById[id]} to={node} />),
        )}
        {nodes.map((node) => (
          <CommitNode key={node.id} node={node} isFocused={focus.includes(node.id)} />
        ))}
        {tags.map((tag) => (
          <GraphTag key={tag.key} tag={tag} />
        ))}
      </svg>
    </div>
  );
}

const shorten = (title = '') => (title.length > 14 ? `${title.slice(0, 13)}…` : title);

/** Scrolls to the first highlighted commit when it is outside the view. */
function useScrollToCommit(container, graph, focus) {
  useLayoutEffect(() => {
    const node = focus.map((id) => graph.nodes.find((item) => item.id === id)).find(Boolean);
    if (!node) return;
    const view = container.current;
    const { scrollTop, scrollLeft, clientHeight, clientWidth } = view;
    if (node.y < scrollTop + 40 || node.y > scrollTop + clientHeight - 40) {
      view.scrollTop = node.y - clientHeight / 2;
    }
    if (node.x < scrollLeft + 40 || node.x > scrollLeft + clientWidth - 120) {
      view.scrollLeft = node.x - 60;
    }
  }, [container, graph, focus]);
}
