import { DialogHost } from './components/dialogs/DialogHost.jsx';
import { FilePanels } from './components/files/FilePanels.jsx';
import { FlightLayer } from './components/FlightLayer.jsx';
import { GraphPanels } from './components/graph/GraphPanels.jsx';
import { Terminal } from './components/terminal/Terminal.jsx';
import { Toolbar } from './components/toolbar/Toolbar.jsx';
import { usePlaygroundStore } from './store/usePlaygroundStore.js';

export function App() {
  const isReady = usePlaygroundStore((state) => state.isReady);
  if (!isReady) return null;

  return (
    <>
      <Toolbar />
      <main className="space-y-3.5 px-5 pt-2.5 pb-6 max-[720px]:px-3">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3.5 max-[1100px]:grid-cols-1">
          <Terminal />
          <FilePanels />
        </div>
        <GraphPanels />
      </main>
      <FlightLayer />
      <DialogHost />
    </>
  );
}
