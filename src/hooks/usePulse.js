import { useEffect, useRef } from 'react';
import { usePlaygroundStore } from '../store/usePlaygroundStore.js';

/** Returns a ref. Its element flashes when a step mentions this panel. */
export function usePulse(panel) {
  const ref = useRef(null);
  const scene = usePlaygroundStore((state) => state.scene);

  useEffect(() => {
    if (!scene.pulse.includes(panel)) return;
    ref.current?.animate(
      [
        { boxShadow: '0 0 0 0 color-mix(in srgb, var(--color-accent) 55%, transparent)' },
        { boxShadow: '0 0 0 14px transparent' },
      ],
      { duration: 1100, easing: 'ease' },
    );
  }, [scene, panel]);

  return ref;
}
