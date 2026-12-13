import { useLayoutEffect, useRef, useState } from 'react';
import { ANIMATION } from '../config.js';

const mix = (from, to, progress) => from + (to - from) * progress;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Moves every item from its old place to its new one. */
function mixItems(before, after, progress) {
  const afterKeys = new Set(after.map((item) => item.key));
  const oldItems = Object.fromEntries(before.map((item) => [item.key, item]));

  const current = after.map((item) => {
    const from = oldItems[item.key] ?? { ...item.enterFrom, opacity: 0 };
    return {
      ...item,
      targetX: item.x,
      targetY: item.y,
      x: mix(from.x, item.x, progress),
      y: mix(from.y, item.y, progress),
      opacity: mix(from.opacity, item.opacity, progress),
    };
  });
  if (progress === 1) return current;

  // Removed items fade out where they are.
  const leaving = before
    .filter((item) => !afterKeys.has(item.key))
    .map((item) => ({ ...item, isLeaving: true, opacity: mix(item.opacity, 0, progress) }));
  return [...current, ...leaving];
}

const mixGraphs = (before, after, progress) => ({
  ...after,
  nodes: mixItems(before.nodes, after.nodes, progress),
  tags: mixItems(before.tags, after.tags, progress),
});

/** Returns the graph as it should be drawn right now, while it moves to `graph`. */
export function useAnimatedGraph(graph) {
  const [frame, setFrame] = useState(() => mixGraphs(graph, graph, 1));
  const currentFrame = useRef(frame);

  useLayoutEffect(() => {
    const before = currentFrame.current;
    const startTime = performance.now();
    let request;

    const draw = (time) => {
      const progress = Math.min(1, Math.max(0, time - startTime) / ANIMATION.step);
      currentFrame.current = mixGraphs(before, graph, easeInOut(progress));
      setFrame(currentFrame.current);
      if (progress < 1) request = requestAnimationFrame(draw);
    };
    draw(startTime);
    return () => cancelAnimationFrame(request);
  }, [graph]);

  return frame;
}
