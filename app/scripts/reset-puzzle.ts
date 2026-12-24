/**
 * Usage: npm run puzzle:reset            (today, UTC)
 *        npm run puzzle:reset -- 2026-01-31
 *
 * Deletes a saved puzzle so the next visit builds it again from the current songs.
 */
import { prisma } from '../lib/prisma';

async function main() {
  const date = process.argv[2] ?? new Date().toISOString().slice(0, 10);
  await prisma.puzzleEntry.deleteMany({ where: { puzzle: { date } } });
  const { count } = await prisma.puzzle.deleteMany({ where: { date } });
  console.log(count ? `Deleted the puzzle for ${date}.` : `No saved puzzle for ${date}.`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
