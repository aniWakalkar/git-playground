/** Splits a command line into words. Text in quotes stays together. */
export const tokenize = (line) =>
  (line.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((word) => word.replace(/^(["'])(.*)\1$/, '$2'));

/** Options that take the next word as their value. */
const OPTIONS_WITH_VALUE = new Set([
  '-m', '--message', '-am', '-b', '-B', '-c', '-C', '-n', '--max-count',
]);

/**
 * ["push", "-u", "origin", "--depth=1"] becomes
 * { words, flags: Set("-u"), values: { "--depth": "1" }, positional: ["push", "origin"] }
 */
export function parseArgs(words) {
  const args = { words, flags: new Set(), values: {}, positional: [] };
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const isOption = word.startsWith('-') && word.length > 1 && !/^-\d/.test(word);
    if (OPTIONS_WITH_VALUE.has(word)) {
      args.values[word] = words[++i] ?? '';
    } else if (!isOption) {
      args.positional.push(word);
    } else if (word.includes('=')) {
      const equals = word.indexOf('=');
      args.values[word.slice(0, equals)] = word.slice(equals + 1);
    } else {
      args.flags.add(word);
    }
  }
  return args;
}

export const hasFlag = (args, ...names) => names.some((name) => args.flags.has(name));

/** The value of the first option that was given, or undefined. */
export const getValue = (args, ...names) =>
  names.map((name) => args.values[name]).find((value) => value !== undefined);

/** Adds quotes to words that need them, so the line can be run again. */
export const joinWords = (words) =>
  words.map((word) => (/\s/.test(word) ? `"${word}"` : word)).join(' ');
