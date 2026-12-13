/**
 * Terminal text. A line is a string, one part, or a list of parts.
 * A part is { text, tone } and its tone decides the colour.
 */
const part = (tone) => (text) => ({ text, tone });

export const success = part('success');
export const danger = part('danger');
export const highlight = part('highlight');
export const hint = part('hint');

/** Converts any output into a list of lines, each one a list of parts. */
export function toLines(output) {
  if (!output) return [];
  const lines = Array.isArray(output) ? output : [output];
  return lines.map((line) =>
    [line].flat().map((item) => (typeof item === 'string' ? { text: item } : item)),
  );
}

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** How many letters have to change to turn one word into the other. */
function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const replaceCost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + replaceCost);
    }
    previous = current;
  }
  return previous[b.length];
}

/** The closest word when it looks like a typo, otherwise undefined. */
export function closestWord(word, candidates) {
  let best;
  let bestDistance = 3;
  for (const candidate of candidates) {
    const distance = editDistance(word, candidate);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}
