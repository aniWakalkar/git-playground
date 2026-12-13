/**
 * A command name with an arrow: "git push ➜".
 * `arrowClassName` can turn the arrow when the panels are below each other.
 */
export function Arrow({ direction = 'right', color = 'text-accent', arrowClassName = '', children }) {
  const arrow = (
    <span aria-hidden="true" className={`text-[20px] leading-none font-bold ${arrowClassName}`}>
      {direction === 'right' ? '➜' : '⬅'}
    </span>
  );
  return (
    <div className={`flex flex-col items-center gap-0.5 text-center leading-[1.3] ${color}`}>
      {direction === 'left' && arrow}
      {children}
      {direction === 'right' && arrow}
    </div>
  );
}
