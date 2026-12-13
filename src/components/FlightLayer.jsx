import { useEffect, useRef, useState } from 'react';
import { ANIMATION } from '../config.js';
import { findPosition } from '../lib/positions.js';
import { usePlaygroundStore } from '../store/usePlaygroundStore.js';
import { FileChip } from './shared/FileChip.jsx';

/** Files and commits that fly from one panel to another. */
export function FlightLayer() {
  const { id, flights } = usePlaygroundStore((state) => state.scene);
  return flights.map((flight, index) => (
    <Flight key={`${id}-${index}`} flight={flight} delay={index * ANIMATION.flightStagger} />
  ));
}

function Flight({ flight, delay }) {
  const ref = useRef(null);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    // Wait for the next frame: then the new commit or file is on the page.
    let animation;
    const request = requestAnimationFrame(() => {
      const end = findPosition(flight.to);
      if (!end) return setIsDone(true);
      animation = ref.current.animate(getKeyframes(ref.current, flight.start, end), {
        duration: ANIMATION.flight,
        delay,
        easing: 'ease-in-out',
        fill: 'both',
      });
      animation.onfinish = () => setIsDone(true);
    });
    return () => {
      cancelAnimationFrame(request);
      animation?.cancel();
    };
  }, [flight, delay]);

  if (isDone) return null;
  return (
    <div ref={ref} className="pointer-events-none fixed top-0 left-0 z-50 opacity-0">
      {flight.file ? (
        <FileChip file={flight.file} className="bg-card shadow-xl" />
      ) : (
        <CommitBall id={flight.commitId} isDownload={flight.from.graph === 'server'} />
      )}
    </div>
  );
}

function CommitBall({ id, isDownload }) {
  const colors = isDownload ? 'border-violet bg-violet-soft' : 'border-success bg-success-soft';
  return (
    <div
      className={`grid size-9 place-items-center rounded-full border-[2.6px] font-mono text-[11px] font-bold shadow-xl ${colors}`}
    >
      {id}
    </div>
  );
}

/** A curved path: up from the start, over the top, down to the end. */
function getKeyframes(element, start, end) {
  const { offsetWidth, offsetHeight } = element;
  const top = { x: (start.x + end.x) / 2, y: Math.min(start.y, end.y) - 50 };
  const transform = (x, y, scale) =>
    `translate(${x - offsetWidth / 2}px, ${y - offsetHeight / 2}px) scale(${scale})`;
  const nearStart = [start.x + (top.x - start.x) * 0.2, start.y + (top.y - start.y) * 0.2];
  return [
    { transform: transform(start.x, start.y, 0.6), opacity: 0 },
    { transform: transform(...nearStart, 1.05), opacity: 1, offset: 0.15 },
    { transform: transform(top.x, top.y, 1.12), opacity: 1, offset: 0.5 },
    { transform: transform(end.x, end.y, 0.9), opacity: 0.15 },
  ];
}
