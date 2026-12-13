import { usePulse } from '../../hooks/usePulse.js';
import { Card } from '../shared/Card.jsx';

export function GraphPanel({ name, header, children }) {
  const ref = usePulse(name);
  return (
    <Card ref={ref} className="flex flex-col max-[1300px]:h-[510px]">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-3.5 py-2">
        {header}
      </header>
      {children}
    </Card>
  );
}
