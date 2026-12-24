import { NextResponse } from 'next/server';
import { getOrCreatePuzzle, serializePuzzle } from '@/lib/puzzle';

// Without this Next.js can prerender the route at build time and serve one puzzle forever.
export const dynamic = 'force-dynamic';

export async function GET() {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD, server timezone
  try {
    const puzzle = await getOrCreatePuzzle(today);
    return NextResponse.json(serializePuzzle(puzzle));
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
