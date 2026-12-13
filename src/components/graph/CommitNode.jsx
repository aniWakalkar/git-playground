const KINDS = {
  localOnly: { className: 'fill-accent-soft stroke-accent' },
  synced: { className: 'fill-success-soft stroke-success' },
  serverOnly: { className: 'fill-violet-soft stroke-violet', dashes: '4 3' },
  abandoned: { className: 'fill-grid stroke-faded', dashes: '3 3' },
};

/** A commit. Its message is visible while the mouse is over it. */
export function CommitNode({ node, isFocused }) {
  const { id, x, y, opacity, message, tagCount } = node;
  const kind = KINDS[node.kind];

  // Below the labels, or centred under the commit when it has none.
  const messagePosition = tagCount
    ? { x: x + 24, y: y + ((tagCount - 1) / 2) * 21 + 25, textAnchor: 'start' }
    : { x: Math.max(x, message.length * 3.4 + 6), y: y + 31, textAnchor: 'middle' };

  return (
    <g
      className="group"
      opacity={opacity}
      data-commit={node.isLeaving ? undefined : id}
      data-x={node.targetX}
      data-y={node.targetY}
    >
      <circle
        cx={x}
        cy={y}
        r={14}
        strokeWidth={2.2}
        strokeDasharray={kind.dashes}
        className={kind.className}
      />
      <text
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        className="pointer-events-none fill-ink font-mono text-[9.5px] font-bold"
      >
        {id}
      </text>
      <text
        {...messagePosition}
        strokeWidth={5}
        strokeLinejoin="round"
        paintOrder="stroke"
        className="pointer-events-none fill-ink stroke-card text-[12px] font-semibold opacity-0 transition-opacity group-hover:opacity-100"
      >
        {message}
      </text>
      {isFocused && !node.isLeaving && (
        <circle
          cx={x}
          cy={y}
          r={19}
          strokeWidth={3}
          className="pointer-events-none animate-ring fill-none stroke-warning"
        />
      )}
    </g>
  );
}
