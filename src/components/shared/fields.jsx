const FIELD =
  'w-full min-w-0 rounded-[7px] border border-line bg-page px-2 py-[7px] font-mono text-[13px] text-ink disabled:opacity-50';

export function TextField({ className = '', ...props }) {
  return (
    <input
      type="text"
      autoComplete="off"
      spellCheck={false}
      className={`${FIELD} ${className}`}
      {...props}
    />
  );
}

export function Select({ options, className = '', ...props }) {
  return (
    <select className={`${FIELD} ${className}`} {...props}>
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}
