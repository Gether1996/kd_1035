/** How many cards of at least `min` px go side by side in `width` px so that the rows are about as long as each other:
 * seven where six fit are 4 + 3, not 6 + 1. */
export function balancedColumns(count: number, width: number, min: number, gap: number): number {
  const fit = Math.max(1, Math.floor((width + gap) / (min + gap)));
  return count <= fit ? Math.max(1, count) : Math.ceil(count / Math.ceil(count / fit));
}

/** the first card of an incomplete last row (0-based) and the half column it starts on (1-based, two per card), so the
 * row is centred; null when every row is full */
export function centredLastRow(count: number, cols: number): { index: number; start: number } | null {
  const rest = count % cols;
  return rest && count > cols ? { index: count - rest, start: cols - rest + 1 } : null;
}
