/** Uppercase, A-Z only - what actually fits in a crossword cell. */
export function normalizeAnswer(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '');
}
