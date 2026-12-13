import { useState } from 'react';
import { getPrompt } from '../../store/commandRunner.js';
import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { Prompt } from './Prompt.jsx';

export function CommandInput({ inputRef }) {
  const repo = usePlaygroundStore((state) => state.repo);
  const history = usePlaygroundStore((state) => state.history);
  const run = usePlaygroundStore((state) => state.run);
  const [text, setText] = useState('');
  /** How many commands back the arrow keys went. 0 is the empty input. */
  const [stepsBack, setStepsBack] = useState(0);

  const typed = history.filter((item) => item.source === 'terminal');

  function submit(commands) {
    run(commands, 'terminal');
    setText('');
    setStepsBack(0);
  }

  function showHistory(steps) {
    if (steps < 0 || steps > typed.length) return;
    setStepsBack(steps);
    setText(steps > 0 ? typed.at(-steps).command : '');
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      showHistory(stepsBack + 1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      showHistory(stepsBack - 1);
    }
  }

  // Several pasted lines run one after the other.
  function handlePaste(event) {
    const pasted = event.clipboardData.getData('text');
    if (!pasted.trim().includes('\n')) return;
    event.preventDefault();
    submit(pasted);
  }

  return (
    <form
      className="flex items-center gap-1.5 border-t border-line px-[9px] py-2 font-mono text-[12px]"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) submit(text);
      }}
    >
      <Prompt prompt={getPrompt(repo)} />
      <input
        ref={inputRef}
        autoFocus
        id="command-input"
        aria-label="Command"
        autoComplete="off"
        spellCheck={false}
        placeholder="git status"
        className="min-w-0 flex-1 bg-transparent text-white caret-[#4ade80] outline-none"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
      />
    </form>
  );
}
