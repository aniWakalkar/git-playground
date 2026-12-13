const VARIANTS = {
  default:
    'border-line bg-card text-ink enabled:hover:border-accent enabled:hover:text-accent',
  primary: 'border-accent bg-accent text-page enabled:hover:brightness-110',
};
const SIZES = {
  medium: 'rounded-[9px] px-3 py-[7px] text-[13.33px] leading-[17px]',
  small: 'rounded-[7px] px-[9px] py-0.5 font-mono text-[11px] font-semibold',
};

export function Button({ variant = 'default', size = 'medium', className = '', ...props }) {
  return (
    <button
      type="button"
      className={`border disabled:cursor-not-allowed disabled:opacity-40 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  );
}
