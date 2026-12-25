'use client';

// What a county says about an election whose date we have not confirmed. Only the first line that
// has not ended is shown, by the reader's day in Eastern time.
import { LinkedText } from '@/components/PartyNote';
import { useToday } from '@/components/useToday';
import type { NextVote } from '@/lib/types';

/** `server` is the day to use where there is no reader yet. */
export function CountyLine({ lines, server }: { lines: NonNullable<NextVote['heldLines']>; server: string }) {
  const today = useToday(server) ?? server;
  const line = lines.find((l) => l.through >= today);
  return line ? <LinkedText parts={line.parts} /> : null;
}
