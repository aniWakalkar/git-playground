import { memo } from 'react';
import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { Prompt } from './Prompt.jsx';

const TONES = {
  success: 'text-[#4ade80]',
  danger: 'text-danger',
  highlight: 'text-[#fbbf24]',
  hint: 'text-[#64748b]',
};
const TEXT = 'mb-1.5 wrap-break-word whitespace-pre-wrap [tab-size:8]';

/** One entry of the terminal: a command, its output, or a suggestion. */
export const TerminalEntry = memo(function TerminalEntry({ entry }) {
  if (entry.type === 'command') {
    return (
      <p className={`${TEXT} mt-1 text-white`}>
        <Prompt prompt={entry.prompt} /> {entry.text}
      </p>
    );
  }
  if (entry.type === 'suggestion') return <Suggestion command={entry.command} />;
  return (
    <pre className={`${TEXT} font-[inherit] ${entry.isError ? 'text-[#fca5a5]' : ''}`}>
      {entry.lines.map((line, index) => (
        <span key={index}>
          {index > 0 && '\n'}
          {line.map((part, partIndex) => (
            <span key={partIndex} className={TONES[part.tone]}>
              {part.text}
            </span>
          ))}
        </span>
      ))}
    </pre>
  );
});

function Suggestion({ command }) {
  const run = usePlaygroundStore((state) => state.run);
  return (
    <button
      type="button"
      onClick={() => run(command)}
      className="mb-2 block rounded-[9px] border border-[#2563eb] bg-[#14324f] px-2.5 py-[5px] text-left text-[12px] font-semibold text-[#bfdbfe] hover:border-accent hover:text-white"
    >
      ▶ Run instead: {command}
    </button>
  );
}
