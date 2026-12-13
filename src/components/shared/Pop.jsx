import { useState } from 'react';
import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';

/** Makes new content pop up, at the moment the flying item lands on it. */
export function Pop({ className = '', ...props }) {
  const [delay] = useState(() => usePlaygroundStore.getState().scene.landingDelay);
  return (
    <div
      className={`animate-pop ${className}`}
      style={{ animationDelay: `${delay}ms` }}
      {...props}
    />
  );
}
