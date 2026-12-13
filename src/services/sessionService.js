/**
 * Loads and saves the user's session. This is the ONLY file that knows where
 * the data lives, so this is the only file to change when an API is ready.
 *
 * session = {
 *   repo:    the repository (see engine/core/repo.js)
 *   entries: what the terminal shows
 *   history: [{ command, source, createdAt }], every command that was run
 * }
 *
 * The functions are async on purpose: with an API they become
 *   loadSession: () => fetch('/api/session').then((response) => response.json())
 */
const STORAGE_KEY = 'git-playground:session';

/** Increase this when the shape of the session changes. Old data is then ignored. */
const VERSION = 1;

export async function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved?.version === VERSION ? saved.session : null;
  } catch (error) {
    console.warn('The saved session could not be read. Starting a new one.', error);
    return null;
  }
}

export async function saveSession(session) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, session }));
  } catch (error) {
    console.warn('The session could not be saved.', error);
  }
}
