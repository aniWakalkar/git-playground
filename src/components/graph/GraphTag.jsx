const KINDS = {
  head: { shape: 'fill-accent stroke-accent', text: 'fill-page' },
  detachedHead: { shape: 'fill-danger stroke-danger', text: 'fill-page' },
  branch: { shape: 'fill-accent-soft stroke-accent', text: 'fill-accent' },
  trackingBranch: { shape: 'fill-warning stroke-warning', text: 'fill-page' },
  serverBranch: { shape: 'fill-success stroke-success', text: 'fill-page' },
  stash: { shape: 'fill-pink-soft stroke-pink', text: 'fill-pink' },
};

/** A label next to a commit: a branch, HEAD or a stash. */
export function GraphTag({ tag }) {
  const { x, y, width, opacity, text } = tag;
  const kind = KINDS[tag.kind];
  return (
    <g opacity={opacity}>
      <rect
        x={x}
        y={y - 9}
        width={width}
        height={18}
        rx={9}
        strokeWidth={1.5}
        className={kind.shape}
      />
      <text
        x={x + width / 2}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        className={`font-mono text-[10px] font-bold ${kind.text}`}
      >
        {text}
      </text>
    </g>
  );
}
