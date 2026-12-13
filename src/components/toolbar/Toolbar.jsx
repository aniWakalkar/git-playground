import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { Button } from '../shared/Button.jsx';

export function Toolbar() {
  const run = usePlaygroundStore((state) => state.run);
  const isBusy = usePlaygroundStore((state) => state.isBusy);
  const openDialog = usePlaygroundStore((state) => state.openDialog);

  async function simulateTeammate() {
    const command = await openDialog({ type: 'teammate' });
    if (command) run(command);
  }

  return (
    <header className="flex flex-wrap items-center gap-2 px-5 pt-4 pb-1 max-[720px]:px-3">
      {/* Disabled while a command is animating, so the file is visible first. */}
      <Button title="Create a brand-new file (untracked)" disabled={isBusy} onClick={() => run('touch')}>
        ➕ Add file
      </Button>
      <Button title="Change a file git already tracks" disabled={isBusy} onClick={() => run('edit')}>
        ✏️ Edit file
      </Button>
      <Button title="A teammate pushes a commit to the server" onClick={simulateTeammate}>
        👥 Simulate teammate push
      </Button>
      <Button
        title="Delete every branch except master (local and server)"
        onClick={() => run('clean-branches')}
      >
        🧹 Clean branches
      </Button>
    </header>
  );
}
