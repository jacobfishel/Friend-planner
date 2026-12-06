/** Background for "n of total are free". Only a full house gets the brightest color. */
export function heat(n: number, total: number) {
  if (!total || n === 0) return "var(--heat-0)";
  if (n === total) return "var(--heat-4)";
  return `var(--heat-${Math.max(1, Math.min(3, Math.ceil((n / total) * 3)))})`;
}
