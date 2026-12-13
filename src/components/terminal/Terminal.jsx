import { useLayoutEffect, useRef } from 'react';
import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { CommandInput } from './CommandInput.jsx';
import { TerminalEntry } from './TerminalEntry.jsx';

export function Terminal() {
  const entries = usePlaygroundStore((state) => state.entries);
  const output = useRef(null);
  const input = useRef(null);

  useLayoutEffect(() => {
    output.current.scrollTop = output.current.scrollHeight;
  }, [entries]);

  // Like in a real terminal, a click anywhere puts the cursor in the input.
  // Selecting text to copy it must still work.
  function focusInput(event) {
    const isSelectingText = !window.getSelection().isCollapsed;
    if (isSelectingText || event.target.closest('button')) return;
    input.current.focus();
  }

  return (
    <section
      aria-label="Terminal"
      onClick={focusInput}
      className="flex cursor-text h-[180px] min-w-0 flex-col overflow-hidden rounded-[14px] border border-line bg-terminal max-[1100px]:h-[270px]"
    >
      <div className="flex items-center gap-1.5 bg-terminal-bar px-3 py-[9px] text-[12px] text-muted">
        <i className="size-[11px] rounded-full bg-danger" />
        <i className="size-[11px] rounded-full bg-[#fbbf24]" />
        <i className="size-[11px] rounded-full bg-[#4ade80]" />
        <span className="ml-2">terminal</span>
      </div>
      <div
        ref={output}
        role="log"
        className="min-h-0 flex-1 overflow-y-auto px-[9px] pt-2 pb-1 font-mono text-[11.5px] text-terminal-ink"
      >
        {entries.map((entry) => (
          <TerminalEntry key={entry.id} entry={entry} />
        ))}
      </div>
      <CommandInput inputRef={input} />
    </section>
  );
}
