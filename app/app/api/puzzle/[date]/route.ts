import { NextResponse } from 'next/server';
import { getOrCreatePuzzle, serializePuzzle } from '@/lib/puzzle';

export async function GET(_req: Request, { params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  const parsed = new Date(`${date}T00:00:00Z`);
  const dateOk =
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().startsWith(date);
  if (!dateOk) {
    return NextResponse.json({ error: 'date must be YYYY-MM-DD' }, { status: 400 });
  }
  // Otherwise anyone could generate (and peek at) upcoming puzzles.
  if (date > new Date().toISOString().slice(0, 10)) {
    return NextResponse.json({ error: 'that puzzle is not available yet' }, { status: 404 });
  }
  try {
    const puzzle = await getOrCreatePuzzle(date);
    return NextResponse.json(serializePuzzle(puzzle));
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
