/** Timing of the animations, in milliseconds. */
export const ANIMATION = {
  /** How long the tree takes to move to its new shape. */
  step: 780,
  /** The pause between two steps. */
  pause: 650,
  /** How long a file or commit is in the air. */
  flight: 936,
  /** The delay between two items that fly together. */
  flightStagger: 120,
  /** When a flying file lands and appears in its new panel. */
  landing: 702,
};

/** Older terminal entries and commands are dropped after this many. */
export const MAX_TERMINAL_ENTRIES = 500;
export const MAX_HISTORY = 500;
