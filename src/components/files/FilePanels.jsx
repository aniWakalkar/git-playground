import { joinWords } from '../../engine/index.js';
import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { Arrow } from '../shared/Arrow.jsx';
import { FileChip } from '../shared/FileChip.jsx';
import { Pop } from '../shared/Pop.jsx';
import { StashEntry } from './StashEntry.jsx';
import { ZonePanel } from './ZonePanel.jsx';

/** The × button of a file runs a normal command, so it is visible in the terminal. */
const getWorkingRemoval = (file) =>
  file.status === 'U'
    ? { label: `Delete ${file.name}`, command: ['rm', file.name] }
    : { label: `Undo the changes in ${file.name}`, command: ['git', 'restore', file.name] };

const getStagingRemoval = (file) => ({
  label: `Move ${file.name} back to the working folder`,
  command: ['git', 'restore', '--staged', file.name],
});

/** The working folder, the staging area and the stash shelf. */
export function FilePanels() {
  const { workingFiles, stagedFiles, stashes } = usePlaygroundStore((state) => state.repo);

  return (
    <div className="grid h-[180px] min-w-0 grid-cols-[minmax(0,1fr)_54px_minmax(0,1fr)_minmax(0,1fr)] max-[720px]:h-auto max-[720px]:grid-cols-1">
      <ZonePanel zone="working" icon="📝" title="Working folder" count={workingFiles.length}>
        <FileList files={workingFiles} getRemoval={getWorkingRemoval} />
      </ZonePanel>

      <div className="grid place-items-center font-mono text-[10.5px] font-semibold max-[720px]:py-1">
        <Arrow arrowClassName="max-[720px]:rotate-90">
          <span className="text-muted">git add</span>
        </Arrow>
      </div>

      <ZonePanel zone="staging" icon="📦" title="Staging area" count={stagedFiles.length}>
        <FileList
          files={stagedFiles}
          getRemoval={getStagingRemoval}
          chipClassName="bg-success-soft"
        />
      </ZonePanel>

      <ZonePanel
        zone="stash"
        icon="🗄️"
        title="Stash shelf"
        count={stashes.length}
        className="ml-3 max-[720px]:mt-3 max-[720px]:ml-0"
      >
        {stashes.map((stash, index) => (
          <StashEntry key={stash.id} stash={stash} index={index} />
        ))}
      </ZonePanel>
    </div>
  );
}

function FileList({ files, getRemoval, chipClassName }) {
  const run = usePlaygroundStore((state) => state.run);
  const isBusy = usePlaygroundStore((state) => state.isBusy);

  return (
    <div className="flex flex-wrap gap-1.5">
      {files.map((file) => {
        const removal = getRemoval(file);
        return (
          <Pop key={`${file.name}:${file.status}`} className="flex">
            <FileChip
              file={file}
              className={chipClassName}
              data-file={file.name}
              removeLabel={removal.label}
              isRemoveDisabled={isBusy}
              onRemove={() => run(joinWords(removal.command))}
            />
          </Pop>
        );
      })}
    </div>
  );
}
