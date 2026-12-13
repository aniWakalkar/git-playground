/** The line between a commit and its parent. */
export function CommitEdge({ from, to }) {
  const middle = (from.y + to.y) / 2;
  return (
    <path
      d={`M${from.x} ${from.y}C${from.x} ${middle} ${to.x} ${middle} ${to.x} ${to.y}`}
      opacity={Math.min(from.opacity, to.opacity)}
      strokeWidth={2}
      strokeDasharray={to.kind === 'abandoned' ? '5 4' : undefined}
      className="fill-none stroke-edge"
    />
  );
}
