const STATUSES = {
  M: { label: 'modified', border: 'border-warning', badge: 'bg-warning' },
  U: { label: 'untracked (new file)', border: 'border-danger', badge: 'bg-danger' },
  A: { label: 'new file, staged', border: 'border-success', badge: 'bg-success' },
};

/** A file name with its git status letter, and a × button when `onRemove` is given. */
export function FileChip({
  file,
  className = 'bg-card',
  onRemove,
  removeLabel,
  isRemoveDisabled,
  ...props
}) {
  const status = STATUSES[file.status];
  return (
    <span
      title={status.label}
      className={`inline-flex items-center gap-1.5 rounded-lg border py-1 pr-[9px] pl-[5px] font-mono text-[12px] whitespace-nowrap ${status.border} ${className}`}
      {...props}
    >
      <b
        className={`grid size-[17px] place-items-center rounded-[5px] text-[10px] text-page ${status.badge}`}
      >
        {file.status}
      </b>
      {file.name}
      {onRemove && (
        <button
          type="button"
          title={removeLabel}
          aria-label={removeLabel}
          disabled={isRemoveDisabled}
          onClick={onRemove}
          className="-my-0.5 -mr-1 grid size-5 place-items-center rounded-md text-[14px] leading-none text-muted enabled:hover:bg-danger enabled:hover:text-page disabled:opacity-40"
        >
          ×
        </button>
      )}
    </span>
  );
}
