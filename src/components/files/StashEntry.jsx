import { Pop } from '../shared/Pop.jsx';

/** Shows the files of a stash, and its message while the mouse is over it. */
export function StashEntry({ stash, index }) {
  return (
    <Pop>
      <div
        data-stash={stash.id}
        title={stash.message}
        className="group mb-1.5 flex min-w-0 items-baseline gap-2 rounded-lg border border-pink bg-pink-soft px-[9px] py-1 text-[12px]"
      >
        <b className="font-mono whitespace-nowrap text-pink">{`stash@{${index}}`}</b>
        <span className="truncate font-mono text-[11px] text-muted group-hover:hidden">
          {stash.files.map((file) => file.name).join(', ')}
        </span>
        <span className="hidden truncate text-[11.5px] group-hover:inline">{stash.message}</span>
      </div>
    </Pop>
  );
}
