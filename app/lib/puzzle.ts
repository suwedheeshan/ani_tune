import { prisma } from './prisma';
import { normalizeAnswer } from './normalize';
import { generateCrossword, assignClueNumbers, type CandidateWord } from './crossword-generator';

const DEFAULT_WORD_COUNT = 12;

/**
 * Returns the puzzle for `date` (YYYY-MM-DD), generating and persisting one
 * from the current song library if it doesn't exist yet. Deterministic per
 * date: songs are chosen with a date-seeded shuffle so the same day always
 * regenerates the same picks if the puzzle row is ever cleared.
 */
export async function getOrCreatePuzzle(date: string, theme = 'Daily Mix') {
  const findExisting = () =>
    prisma.puzzle.findUnique({
      where: { date },
      include: { entries: { include: { song: true } } },
    });

  const existing = await findExisting();
  if (existing) return existing;

  const songs = await prisma.song.findMany({ where: { previewUrl: { not: null } } });
  if (songs.length < 3) {
    throw new Error(
      `Not enough songs with preview clips to build a puzzle (have ${songs.length}, need at least 3). Import more songs first.`,
    );
  }

  const shuffled = seededShuffle(songs, date);
  const pool: CandidateWord[] = shuffled.map((s) => ({ songId: s.id, answer: s.answer }));

  const grid = generateCrossword(pool, DEFAULT_WORD_COUNT);
  const numbered = assignClueNumbers(grid.placements);

  try {
    return await prisma.puzzle.create({
      data: {
        date,
        theme,
        rows: grid.rows,
        cols: grid.cols,
        entries: {
          create: numbered.map((p) => ({
            songId: p.songId,
            answer: p.answer,
            direction: p.direction,
            row: p.row,
            col: p.col,
            clueNumber: p.clueNumber,
          })),
        },
      },
      include: { entries: { include: { song: true } } },
    });
  } catch (err) {
    // Two first visitors can race to create the same date; use whichever won.
    const winner = await findExisting();
    if (winner) return winner;
    throw err;
  }
}

/** Shape a puzzle for the client: never leak the answer text itself. */
export function serializePuzzle(puzzle: Awaited<ReturnType<typeof getOrCreatePuzzle>>) {
  return {
    date: puzzle.date,
    theme: puzzle.theme,
    rows: puzzle.rows,
    cols: puzzle.cols,
    entries: [...puzzle.entries].sort((a, b) => a.clueNumber - b.clueNumber).map((e) => ({
      id: e.id,
      clueNumber: e.clueNumber,
      direction: e.direction,
      row: e.row,
      col: e.col,
      length: e.answer.length,
      clue: {
        animeName: e.song.animeName,
        // Say what to type, but never send the title or artist: one of them is the answer.
        answerType: normalizeAnswer(e.song.title) === e.answer ? 'title' : 'artist',
        role: e.song.role,
        previewUrl: e.song.previewUrl,
        artworkUrl: e.song.artworkUrl,
      },
    })),
  };
}

/** Checks a submitted answer for one entry without exposing the full answer key. */
export async function checkAnswer(entryId: string, guess: string): Promise<boolean> {
  const entry = await prisma.puzzleEntry.findUnique({ where: { id: entryId } });
  if (!entry) return false;
  return entry.answer === normalizeAnswer(guess);
}

/** Simple deterministic shuffle seeded by the date string, so a given day is reproducible. */
function seededShuffle<T>(arr: T[], seed: string): T[] {
  let s = hashCode(seed);
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) || 1;
}
