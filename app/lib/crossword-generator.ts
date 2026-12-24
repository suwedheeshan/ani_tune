/**
 * Crossword grid generator.
 *
 * Takes a pool of candidate answers (already normalized: uppercase, A-Z only)
 * and places as many as possible into a single connected crossword grid by
 * finding letter intersections, with validity checks (no letter clashes, no
 * accidental touching words).
 *
 * This is intentionally a "good enough for a daily puzzle game" generator,
 * not a full constraint-solver like professional crossword software.
 */

export interface CandidateWord {
  songId: string;
  answer: string; // normalized, A-Z only, length >= 3
}

export type Direction = 'ACROSS' | 'DOWN';

export interface Placement {
  songId: string;
  answer: string;
  row: number;
  col: number;
  direction: Direction;
}

export interface GeneratedGrid {
  placements: Placement[];
  rows: number;
  cols: number;
}

const VIRTUAL_OFFSET = 60; // headroom so words can extend in any direction before cropping

function cellsFor(p: { row: number; col: number; direction: Direction; answer: string }) {
  const cells: { row: number; col: number; ch: string }[] = [];
  for (let i = 0; i < p.answer.length; i++) {
    cells.push({
      row: p.direction === 'DOWN' ? p.row + i : p.row,
      col: p.direction === 'ACROSS' ? p.col + i : p.col,
      ch: p.answer[i],
    });
  }
  return cells;
}

/**
 * Checks whether placing `candidate` on `grid` is valid:
 * - every overlapping cell must match the existing letter
 * - the cell immediately before the start and after the end (in its own direction) must be empty
 * - non-intersection cells must not have letters directly adjacent perpendicular to them
 *   (prevents words accidentally touching sideways)
 */
function isValidPlacement(
  grid: Map<string, string>,
  candidate: { row: number; col: number; direction: Direction; answer: string },
): boolean {
  const cells = cellsFor(candidate);

  const before =
    candidate.direction === 'ACROSS'
      ? { row: candidate.row, col: candidate.col - 1 }
      : { row: candidate.row - 1, col: candidate.col };
  const after =
    candidate.direction === 'ACROSS'
      ? { row: candidate.row, col: candidate.col + candidate.answer.length }
      : { row: candidate.row + candidate.answer.length, col: candidate.col };
  if (grid.has(`${before.row},${before.col}`)) return false;
  if (grid.has(`${after.row},${after.col}`)) return false;

  // Stepping along the word, two filled cells in a row would mean it overlaps a parallel word.
  let previousWasFilled = false;
  let hasIntersection = false;

  for (const cell of cells) {
    const key = `${cell.row},${cell.col}`;
    const existing = grid.get(key);

    if (existing) {
      if (existing !== cell.ch) return false; // letter clash
      if (previousWasFilled) return false;
      previousWasFilled = true;
      hasIntersection = true;
      continue; // intersections are allowed to touch neighbouring letters
    }

    previousWasFilled = false;

    const neighbours =
      candidate.direction === 'ACROSS'
        ? [
            { row: cell.row - 1, col: cell.col },
            { row: cell.row + 1, col: cell.col },
          ]
        : [
            { row: cell.row, col: cell.col - 1 },
            { row: cell.row, col: cell.col + 1 },
          ];
    for (const n of neighbours) {
      if (grid.has(`${n.row},${n.col}`)) return false;
    }
  }

  return hasIntersection;
}

export function generateCrossword(
  pool: CandidateWord[],
  targetWordCount = 12,
): GeneratedGrid {
  const seen = new Set<string>();
  const words = pool
    .filter((w) => w.answer.length >= 3 && w.answer.length <= 14)
    .filter((w) => {
      if (seen.has(w.answer)) return false;
      seen.add(w.answer);
      return true;
    })
    .sort((a, b) => b.answer.length - a.answer.length);

  if (words.length === 0) {
    return { placements: [], rows: 0, cols: 0 };
  }

  const grid = new Map<string, string>();
  const placements: Placement[] = [];

  const first = words[0];
  const firstPlacement: Placement = {
    songId: first.songId,
    answer: first.answer,
    row: VIRTUAL_OFFSET,
    col: VIRTUAL_OFFSET,
    direction: 'ACROSS',
  };
  for (const cell of cellsFor(firstPlacement)) grid.set(`${cell.row},${cell.col}`, cell.ch);
  placements.push(firstPlacement);

  const remaining = words.slice(1);

  for (const word of remaining) {
    if (placements.length >= targetWordCount) break;

    let bestPlacement: Placement | null = null;

    for (const placed of placements) {
      for (let pi = 0; pi < placed.answer.length; pi++) {
        const letter = placed.answer[pi];
        for (let wi = 0; wi < word.answer.length; wi++) {
          if (word.answer[wi] !== letter) continue;

          const crossDirection: Direction = placed.direction === 'ACROSS' ? 'DOWN' : 'ACROSS';
          const intersectRow = placed.direction === 'ACROSS' ? placed.row : placed.row + pi;
          const intersectCol = placed.direction === 'ACROSS' ? placed.col + pi : placed.col;

          const candidate: Placement = {
            songId: word.songId,
            answer: word.answer,
            direction: crossDirection,
            row: crossDirection === 'DOWN' ? intersectRow - wi : intersectRow,
            col: crossDirection === 'ACROSS' ? intersectCol - wi : intersectCol,
          };

          if (isValidPlacement(grid, candidate)) {
            bestPlacement = candidate;
            break;
          }
        }
        if (bestPlacement) break;
      }
      if (bestPlacement) break;
    }

    if (bestPlacement) {
      for (const cell of cellsFor(bestPlacement)) grid.set(`${cell.row},${cell.col}`, cell.ch);
      placements.push(bestPlacement);
    }
    // No valid intersection found -> word sits out of today's puzzle rather
    // than breaking grid connectivity.
  }

  let minRow = Infinity,
    minCol = Infinity,
    maxRow = -Infinity,
    maxCol = -Infinity;
  for (const p of placements) {
    for (const cell of cellsFor(p)) {
      minRow = Math.min(minRow, cell.row);
      minCol = Math.min(minCol, cell.col);
      maxRow = Math.max(maxRow, cell.row);
      maxCol = Math.max(maxCol, cell.col);
    }
  }

  const cropped = placements.map((p) => ({
    ...p,
    row: p.row - minRow,
    col: p.col - minCol,
  }));

  return {
    placements: cropped,
    rows: maxRow - minRow + 1,
    cols: maxCol - minCol + 1,
  };
}

/**
 * Assigns standard crossword clue numbers: scan the grid top-left to
 * bottom-right; a cell gets a number if it's the start of an ACROSS and/or
 * DOWN entry.
 */
export function assignClueNumbers(
  placements: Placement[],
): (Placement & { clueNumber: number })[] {
  const startKeys = Array.from(new Set(placements.map((p) => `${p.row},${p.col}`))).sort(
    (a, b) => {
      const [ar, ac] = a.split(',').map(Number);
      const [br, bc] = b.split(',').map(Number);
      return ar - br || ac - bc;
    },
  );

  const starts = new Map<string, number>();
  startKeys.forEach((key, idx) => starts.set(key, idx + 1));

  return placements.map((p) => ({ ...p, clueNumber: starts.get(`${p.row},${p.col}`)! }));
}
