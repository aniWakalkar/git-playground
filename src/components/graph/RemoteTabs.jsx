import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { Button } from '../shared/Button.jsx';

/** Chooses which server is shown. Hidden when there is only one. */
export function RemoteTabs({ names, active }) {
  const selectRemote = usePlaygroundStore((state) => state.selectRemote);
  if (names.length < 2) return null;

  return (
    <div className="flex gap-1">
      {names.map((name) => (
        <Button
          key={name}
          size="small"
          variant={name === active ? 'primary' : 'default'}
          aria-pressed={name === active}
          onClick={() => selectRemote(name)}
        >
          {name}
        </Button>
      ))}
    </div>
  );
}
