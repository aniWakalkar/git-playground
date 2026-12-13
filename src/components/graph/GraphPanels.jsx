import { useMemo } from 'react';
import { buildLocalGraph, buildServerGraph } from '../../lib/graphLayout.js';
import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { Arrow } from '../shared/Arrow.jsx';
import { CardTitle } from '../shared/Card.jsx';
import { CommitGraph } from './CommitGraph.jsx';
import { GraphPanel } from './GraphPanel.jsx';
import { RemoteTabs } from './RemoteTabs.jsx';

/** The tree on the user's computer, next to the tree on the server. */
export function GraphPanels() {
  const repo = usePlaygroundStore((state) => state.repo);
  const localGraph = useMemo(() => buildLocalGraph(repo), [repo]);
  const serverGraph = useMemo(() => buildServerGraph(repo), [repo]);
  const { activeRemote } = repo;

  return (
    <div className="grid h-[calc(100vh-295px)] min-h-[420px] grid-cols-[minmax(0,3fr)_56px_minmax(0,2fr)] max-[1300px]:h-auto max-[1300px]:grid-cols-1">
      <GraphPanel
        name="local"
        header={<CardTitle icon="💻">Your computer (local repository)</CardTitle>}
      >
        <CommitGraph name="local" graph={localGraph} emptyText="No commits here yet." />
      </GraphPanel>

      <div className="flex flex-col items-center justify-center gap-3.5 font-mono text-[11px] font-semibold max-[1300px]:flex-row max-[1300px]:gap-7 max-[1300px]:py-2">
        <Arrow arrowClassName="max-[1300px]:rotate-90">git push</Arrow>
        <Arrow direction="left" color="text-violet" arrowClassName="max-[1300px]:rotate-90">
          <span>git fetch</span>
          <span>git pull</span>
        </Arrow>
      </div>

      <GraphPanel
        name="server"
        header={
          <>
            <CardTitle icon="☁️">Server: {activeRemote ?? 'none'}</CardTitle>
            <span className="font-mono text-[11px] text-muted">
              {repo.remotes[activeRemote]?.url}
            </span>
            <RemoteTabs names={Object.keys(repo.remotes)} active={activeRemote} />
          </>
        }
      >
        {/* The key starts a new tree instead of morphing one server into another. */}
        <CommitGraph
          key={activeRemote}
          name="server"
          graph={serverGraph}
          emptyText={
            activeRemote
              ? `Empty repository. Push a branch to it: git push ${activeRemote} <branch>`
              : 'No remotes. Add one: git remote add origin <url>'
          }
        />
      </GraphPanel>
    </div>
  );
}
