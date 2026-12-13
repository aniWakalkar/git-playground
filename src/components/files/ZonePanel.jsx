import { usePulse } from '../../hooks/usePulse.js';
import { Card, CardTitle } from '../shared/Card.jsx';

/** A card with a title, the number of items and the items. */
export function ZonePanel({ zone, icon, title, count, className = '', children }) {
  const ref = usePulse(zone);
  return (
    <Card
      ref={ref}
      data-zone={zone}
      className={`h-[180px] overflow-x-hidden overflow-y-auto px-3.5 py-3 ${className}`}
    >
      <div className="mb-2.5">
        <CardTitle icon={icon}>
          {title}
          <span className="ml-1.5 rounded-[10px] border border-line bg-page px-[7px] text-[11px] text-ink">
            {count}
          </span>
        </CardTitle>
      </div>
      {children}
    </Card>
  );
}
