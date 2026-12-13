export function Card({ className = '', ...props }) {
  return (
    <section className={`min-w-0 rounded-[14px] border border-line bg-card ${className}`} {...props} />
  );
}

export function CardTitle({ icon, children }) {
  return (
    <h2 className="text-[11.5px] font-bold tracking-[.6px] text-muted uppercase">
      <span aria-hidden="true">{icon}</span> {children}
    </h2>
  );
}
