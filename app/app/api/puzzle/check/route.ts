import { NextResponse } from 'next/server';
import { checkAnswer } from '@/lib/puzzle';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.entryId || typeof body?.guess !== 'string') {
    return NextResponse.json({ error: 'entryId and guess are required' }, { status: 400 });
  }
  const correct = await checkAnswer(body.entryId, body.guess);
  return NextResponse.json({ correct });
}
