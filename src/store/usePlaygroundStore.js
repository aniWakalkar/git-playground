/**
 * The application state. Components read from here and call the actions.
 * How a command is played step by step is in commandRunner.js.
 */
import { create } from 'zustand';
import { MAX_HISTORY, MAX_TERMINAL_ENTRIES } from '../config.js';
import { createRepo } from '../engine/index.js';
import { loadSession, saveSession } from '../services/sessionService.js';
import { playCommand } from './commandRunner.js';

const WELCOME = {
  id: 0,
  type: 'output',
  lines: [[{ text: '# Welcome! This is a simulated repo called "project".', tone: 'hint' }]],
};

/** What the last step wants to show: highlights, flashes and flying items. */
const EMPTY_SCENE = { id: 0, focus: [], pulse: [], flights: [], landingDelay: 0 };

/** Commands that wait until the current one is finished. */
const queue = [];

export const usePlaygroundStore = create((set, get) => ({
  // Saved session
  repo: createRepo(),
  entries: [WELCOME],
  history: [],

  // Temporary UI state
  isReady: false,
  isBusy: false,
  scene: EMPTY_SCENE,
  /** The open dialog: { type, ...props, onClose(answer) } or null. */
  dialog: null,

  async loadSavedSession() {
    const session = await loadSession();
    set({ ...session, isReady: true });
  },

  /** Runs one or more commands, one per line. Lines that start with # are ignored. */
  async run(text, source = 'button') {
    const commands = text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));
    if (!commands.length) return;

    const createdAt = new Date().toISOString();
    const newHistory = commands.map((command) => ({ command, source, createdAt }));
    set({ history: [...get().history, ...newHistory].slice(-MAX_HISTORY) });
    queue.push(...commands);
    if (get().isBusy) return;

    set({ isBusy: true });
    try {
      while (queue.length) {
        await playCommand(queue.shift(), { store: get(), hasMore: () => queue.length > 0 });
        await get().save();
      }
    } finally {
      set({ isBusy: false });
    }
  },

  save() {
    const { repo, entries, history } = get();
    return saveSession({ repo, entries, history });
  },

  selectRemote(name) {
    if (get().isBusy) return;
    set({ repo: { ...get().repo, activeRemote: name }, scene: EMPTY_SCENE });
    get().save();
  },

  addEntry(entry) {
    const { entries } = get();
    const id = (entries.at(-1)?.id ?? 0) + 1;
    set({ entries: [...entries, { id, ...entry }].slice(-MAX_TERMINAL_ENTRIES) });
  },
  clearEntries: () => set({ entries: [] }),

  /** Shows the result of one step. */
  showStep(repo, scene) {
    set({ repo, scene: { ...EMPTY_SCENE, ...scene, id: get().scene.id + 1 } });
  },
  restoreRepo: (repo) => set({ repo }),

  /** Opens a dialog and resolves with the user's answer, or null when cancelled. */
  openDialog(dialog) {
    return new Promise((resolve) => {
      set({
        dialog: {
          ...dialog,
          onClose(answer = null) {
            set({ dialog: null });
            resolve(answer);
          },
        },
      });
    });
  },
}));
