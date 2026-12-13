/** Plays the steps of one command: change the data, print, animate, wait. */
import { ANIMATION } from '../config.js';
import { runCommand, toLines } from '../engine/index.js';
import { headCommit, isDetached } from '../engine/core/history.js';
import { fail } from '../engine/core/steps.js';
import { findPosition } from '../lib/positions.js';

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export const getPrompt = (repo) =>
  isDetached(repo)
    ? { label: `HEAD ${headCommit(repo)}`, isDetached: true }
    : { label: repo.head.branch, isDetached: false };

export async function playCommand(line, { store, hasMore }) {
  const originalRepo = store.repo;
  // Steps change this copy. React always gets a fresh snapshot of it.
  const draft = structuredClone(originalRepo);
  store.addEntry({ type: 'command', prompt: getPrompt(draft), text: line });

  try {
    const steps = runCommand(draft, line);
    while (steps.length) {
      const step = steps.shift();
      if (step.then) {
        steps.unshift(...step.then());
        continue;
      }
      if (step.ask) {
        steps.unshift(...step.answer(await store.openDialog(step.ask)));
        continue;
      }
      await playStep(step, draft, store);
      if (step.isError) return;
      if (steps.length || hasMore()) await wait(ANIMATION.pause);
    }
  } catch (error) {
    // A bug in a command must not leave a half-changed repository behind.
    console.error(error);
    store.restoreRepo(originalRepo);
    printStep(fail(`error: ${error.message}`), store);
  }
}

async function playStep(step, draft, store) {
  // The start of a flight is measured now, because the item disappears below.
  const flights = (step.flights?.() ?? [])
    .map((flight) => ({ ...flight, start: findPosition(flight.from) }))
    .filter((flight) => flight.start);

  step.apply?.();
  if (step.clearTerminal) store.clearEntries();
  printStep(step, store);
  store.showStep(structuredClone(draft), {
    flights,
    focus: step.focus?.().filter(Boolean) ?? [],
    pulse: step.pulse ?? [],
    landingDelay: flights.length ? ANIMATION.landing : 0,
  });

  const flightTime = flights.length
    ? ANIMATION.flight + (flights.length - 1) * ANIMATION.flightStagger
    : 0;
  await wait(Math.max(ANIMATION.step, flightTime));
}

function printStep(step, store) {
  const lines = toLines(step.output);
  if (lines.length) store.addEntry({ type: 'output', lines, isError: Boolean(step.isError) });
  if (step.suggestion) store.addEntry({ type: 'suggestion', command: step.suggestion });
}
