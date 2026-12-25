/** How many spaces one level of indentation is when the code doesn't say. */
export const DEFAULT_INDENT = 4;

/**
 * Reads the indentation from the code: how far lines step in from the line above, and which step is
 * the most common (the smaller one if two are tied). Null if nothing is indented.
 */
export function detectIndent(code: string): number | null {
  const votes = new Map<number, number>();
  let prev = 0;
  for (const line of code.split("\n")) {
    const text = line.trimStart();
    // blank lines and the " * " inside block comments say nothing about the indentation
    if (!text || text[0] === "*") continue;
    const width = line.length - text.length;
    const step = width - prev;
    if (step >= 2 && step <= 8) votes.set(step, (votes.get(step) ?? 0) + 1);
    prev = width;
  }
  let best: number | null = null;
  for (const [step, n] of votes) {
    const top = best === null ? 0 : votes.get(best)!;
    if (n > top || (n === top && step < best!)) best = step;
  }
  return best;
}

/** The same code with every level of indentation `to` spaces wide. Extra alignment spaces are kept. */
export function reindent(code: string, to: number): string {
  const from = detectIndent(code);
  if (!from || from === to) return code;
  return code
    .split("\n")
    .map((line) => {
      const text = line.trimStart();
      const width = line.length - text.length;
      return " ".repeat(Math.floor(width / from) * to + (width % from)) + text;
    })
    .join("\n");
}
