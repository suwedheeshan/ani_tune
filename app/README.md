# AniTune

A daily anime-song crossword — like Crosstune, but every clue is an anime opening or ending clip. Full-stack Next.js (App Router + API routes + Prisma), no separate backend needed.

## How it works

- You keep a library of anime songs (`Song` rows: title, artist, anime, OP/ED, etc).
- Each song is looked up on the **iTunes Search API** (free, no key needed) to grab a 30-second preview clip and artwork. Spotify killed public preview URLs in Nov 2024, so iTunes is the reliable free legal source.
- Every day, `getOrCreatePuzzle()` picks songs from your library (deterministically shuffled by date) and runs them through a custom crossword-layout algorithm (`lib/crossword-generator.ts`) that intersects the words into a grid.
- The crossword **answer** is the normalized artist name (configurable to song title instead, per-row, at import time) — never sent to the browser. The client only ever receives clue metadata (anime name, OP/ED, clip URL, artwork) plus each answer's length and position. Guesses are checked server-side via `/api/puzzle/check`.

## Project layout

```
app/
  app/
    page.tsx                  → renders the game
    layout.tsx, globals.css   → fonts + design tokens
    api/puzzle/daily/route.ts       → GET today's puzzle (generates + caches it)
    api/puzzle/[date]/route.ts      → GET a specific day's puzzle
    api/puzzle/check/route.ts       → POST { entryId, guess } → { correct }
  components/
    GameBoard.tsx     → main game state + layout
    CrosswordGrid.tsx → renders the grid
    AudioPlayer.tsx   → clip playback
  lib/
    prisma.ts, itunes.ts, normalize.ts, puzzle.ts, crossword-generator.ts
  prisma/schema.prisma
  scripts/import-songs.ts   → CSV importer (run this to load your song library)
  sample-songs.csv          → example file showing the expected columns
```

## Run it locally

```bash
cd app
npm install
cp .env.example .env          # already points at a local SQLite file, no setup needed
npx prisma generate
npx prisma db push            # creates dev.db with the Song/Puzzle/PuzzleEntry tables
npm run import:songs -- songs.csv   # your song library — see format below
npm run dev                   # http://localhost:3000
```

## Your song database

Point the importer at any CSV with these columns:

```
title,artist,animeName,role,answerSource
Gurenge,LiSA,Demon Slayer: Kimetsu no Yaiba,OP,artist
```

- `role` is `OP`, `ED`, or `INSERT`.
- `answerSource` is `artist` or `title` — whichever one you want players to type in as the crossword answer. Leave it blank to default to `artist`.
- Re-running the importer is safe — it upserts on (title, artist), so you can add new rows to the same CSV and re-run anytime to grow your library. Songs the iTunes API can't find a preview for (by that exact artist) are still saved but won't be used in a puzzle until they have a clip.
- Each day's puzzle is saved the first time someone opens it. To rebuild it after changing songs, run `npm run puzzle:reset`.

You mentioned your songs live at `D:\tune` — that's a path on your own computer, so I can't read it directly. Export whatever you have there into this CSV format (a quick script or even manually for a first batch) and upload the CSV here, or just copy it into the `app/` folder yourself before running the importer.

## Deploying

**Frontend + API (this whole app):** push to GitHub, import into [Vercel](https://vercel.com/new), done — Vercel builds Next.js automatically.

**Database:** SQLite's local file won't persist on Vercel's serverless functions. Before deploying:
1. Create a free Postgres database on [Neon](https://neon.tech) or [Supabase](https://supabase.com).
2. In `prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
3. Set `DATABASE_URL` in Vercel's project settings to the Postgres connection string.
4. Run `npx prisma db push` once (locally, pointed at the prod `DATABASE_URL`) to create the tables, then run the importer against it the same way.

## Copyright note

This only ever streams 30-second official preview clips via Apple's iTunes API — never full copyrighted tracks, and no hosting of your own MP3 rips of anime OPs/EDs. Keep it that way if this goes public.

## What's still worth adding

- A "share your results" screen (like Wordle's grid emoji).
- Admin auth on the importer if you turn it into an API route instead of a local script.
- Per-cell letter-by-letter typing in the grid (currently you type the whole answer at once in the side panel) — nice-to-have, not required to play.
