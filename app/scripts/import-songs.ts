/**
 * Usage: npm run import:songs -- path/to/songs.csv
 *
 * CSV columns (header row required): title,artist,animeName,role,answerSource
 *   - title       song title, e.g. "Gurenge"
 *   - artist      performing artist, e.g. "LiSA"
 *   - animeName   e.g. "Demon Slayer: Kimetsu no Yaiba"
 *   - role        OP | ED | INSERT
 *   - answerSource  which column the crossword answer is drawn from: "artist" or "title"
 *                   (optional, defaults to "artist")
 *
 * For each row, this looks the song up on the free iTunes Search API to grab
 * a 30-second preview clip + artwork, then upserts it into the Song table.
 * Songs with no match (no previewUrl) are still saved, but getOrCreatePuzzle
 * only builds grids from songs that DO have a clip, so they just won't be
 * used until a preview turns up (e.g. you improve the search term).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import { prisma } from '../lib/prisma';
import { searchITunesTrack } from '../lib/itunes';
import { normalizeAnswer } from '../lib/normalize';

interface Row {
  title: string;
  artist: string;
  animeName: string;
  role: string;
  answerSource?: string;
}

async function main() {
  const csvPath = process.argv[2];
  if (!csvPath) {
    console.error('Usage: npm run import:songs -- path/to/songs.csv');
    process.exit(1);
  }

  const raw = fs.readFileSync(path.resolve(csvPath), 'utf-8');
  const rows: Row[] = parse(raw, { columns: true, skip_empty_lines: true, trim: true });

  console.log(`Importing ${rows.length} songs from ${csvPath}…`);

  let matched = 0;
  let skippedNoAnswer = 0;

  for (const [i, row] of rows.entries()) {
    const answerSourceValue = (row.answerSource?.toLowerCase() === 'title' ? row.title : row.artist) ?? '';
    const answer = normalizeAnswer(answerSourceValue);

    if (answer.length < 3) {
      console.warn(`  [${i + 1}/${rows.length}] skipping "${row.title}" — answer too short after normalizing`);
      skippedNoAnswer++;
      continue;
    }

    const searchTerm = `${row.artist} ${row.title}`;
    // undefined = iTunes unreachable or rate limited: keep whatever clip is already saved.
    const track = await searchITunesTrack(row.artist, row.title).catch((err) => {
      console.warn(`  ${err.message}`);
      return undefined;
    });
    const clip =
      track === undefined
        ? {}
        : {
            itunesTrackId: track ? String(track.trackId) : null,
            previewUrl: track?.previewUrl ?? null,
            artworkUrl: track?.artworkUrl100 ?? null,
            durationMs: track?.trackTimeMillis ?? null,
          };
    if (track?.previewUrl) matched++;

    await prisma.song.upsert({
      where: { title_artist: { title: row.title, artist: row.artist } },
      update: { animeName: row.animeName, role: row.role, searchTerm, answer, ...clip },
      create: {
        title: row.title,
        artist: row.artist,
        animeName: row.animeName,
        role: row.role,
        searchTerm,
        answer,
        ...clip,
      },
    });

    console.log(
      `  [${i + 1}/${rows.length}] ${row.artist} — ${row.title} ${track?.previewUrl ? '✓ clip found' : '✗ no clip'}`,
    );

    // Be polite to the free public API.
    await new Promise((r) => setTimeout(r, 3000));
  }

  console.log(`\nDone. ${matched}/${rows.length} songs matched a preview clip. ${skippedNoAnswer} skipped.`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
