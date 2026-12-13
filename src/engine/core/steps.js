/**
 * A command returns a list of steps. The runner plays them one by one.
 * Every field is optional:
 *
 *   apply()        changes the repository
 *   output         text for the terminal: a string, or a list of lines (see text.js)
 *   isError        prints the output in red and stops the command
 *   suggestion     a command offered as a "Run instead" button
 *   focus()        ids of the commits to highlight
 *   pulse          panels to flash: working | staging | stash | local | server
 *   flights()      things that fly from one place to another
 *   clearTerminal  empties the terminal
 *
 * Two special steps create more steps while the command runs:
 *
 *   then()         returns steps that depend on the result of the earlier ones
 *   ask, answer()  opens a dialog, then answer(value) returns the next steps
 */
export const step = (apply, extras = {}) => ({ apply, ...extras });
export const print = (output, extras = {}) => ({ output, ...extras });
export const fail = (output, suggestion) => ({ output, isError: true, suggestion });
export const continueWith = (then) => ({ then });
export const ask = (dialog, answer) => ({ ask: dialog, answer });

/** Places that a flight can start from or land on. */
export const at = {
  file: (zone, name) => ({ type: 'file', zone, name }),
  commit: (graph, id) => ({ type: 'commit', graph, id }),
  stash: (id) => ({ type: 'stash', id }),
};

export const flyFile = (file, from, to) => ({ from, to, file });
export const flyCommit = (commitId, from, to) => ({ from, to, commitId });

/** A commit that is copied inside the local tree (rebase, cherry-pick). */
export const flyCopy = (fromId, toId) =>
  flyCommit(fromId, at.commit('local', fromId), at.commit('local', toId));
